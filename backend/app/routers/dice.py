from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.dice.engine import MAX_DICE, MAX_TIMES, DiceError, dice_in, parse, resolve_attacks, resolve_saves, roll
from app.routers.campaigns import CurrentUser, _user_dir, _write_json
from app.routers.records import list_records, new_id, now, read_record, record_file


# ---------- the dice tower ----------
# Every roll in WebChar goes through here; the engine is app/dice/engine.py.
# Nothing is saved except loadouts — the roll log lives in the browser
# while the app is open.
#
#   POST /dice/roll      free rolls: [{label, expression, times, mode, against}]
#   POST /dice/saves     many targets save against one effect
#   POST /dice/attacks   volleys of attacks against an AC
#
#   GET    /dice/loadouts        your saved loadouts (all campaigns)
#   POST   /dice/loadouts        {data}
#   PUT    /dice/loadouts/{id}   {data}
#   DELETE /dice/loadouts/{id}

router = APIRouter(prefix="/dice", tags=["dice"])

Mode = Literal["normal", "advantage", "disadvantage"]
CritRule = Literal["double_dice", "max_plus_roll"]
LOADOUTS_DIR = "dice_loadouts"


def _rolled(fn, *args):
    """Run the engine; anything it can't roll comes back as a 400 with its reason."""
    try:
        return fn(*args)
    except DiceError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ---------- free rolls ----------

class RollLine(BaseModel):
    label: str = ""
    expression: str = Field(max_length=200)
    times: int = Field(default=1, ge=1, le=MAX_TIMES)
    mode: Mode = "normal"
    against: int | None = Field(default=None, ge=-100, le=1000)  # count how many reach this (an AC, a DC)


class RollRequest(BaseModel):
    rolls: list[RollLine] = Field(min_length=1, max_length=50)


@router.post("/roll")
def roll_dice(payload: RollRequest, current_user: CurrentUser):
    def run():
        dice = sum(dice_in(parse(line.expression)) * line.times for line in payload.rolls)
        if dice > MAX_DICE:
            raise DiceError(f"That's more than {MAX_DICE:,} dice in one go")
        out = []
        for line in payload.rolls:
            results = [roll(line.expression, mode=line.mode) for _ in range(line.times)]
            out.append({**line.model_dump(), "results": results, "total": sum(r["total"] for r in results)})
        return {"rolls": out}

    return _rolled(run)


# ---------- saves and attacks ----------

class DamagePart(BaseModel):
    dice: str = Field(default="0", max_length=100)
    type: str = Field(default="untyped", max_length=40)
    given: int | None = Field(default=None, ge=0, le=100_000)  # what the real dice showed


class Defenses(BaseModel):
    resistances: list[str] = []
    immunities: list[str] = []
    vulnerabilities: list[str] = []


class SaveTarget(BaseModel):
    key: str
    name: str = ""
    save_bonus: int = Field(default=0, ge=-30, le=50)
    mode: Mode = "normal"
    given: int | None = Field(default=None, ge=1, le=20)
    defenses: Defenses = Defenses()


class SaveRequest(BaseModel):
    dc: int = Field(ge=1, le=60)
    on_success: Literal["half", "none"] = "half"
    damage: list[DamagePart] = Field(default=[], max_length=10)
    damage_roll: Literal["once", "each"] = "once"
    targets: list[SaveTarget] = Field(min_length=1, max_length=MAX_TIMES)


@router.post("/saves")
def roll_saves(payload: SaveRequest, current_user: CurrentUser):
    return _rolled(resolve_saves, payload.model_dump())


class Volley(BaseModel):
    key: str = ""
    name: str = ""
    count: int = Field(default=1, ge=1, le=MAX_TIMES)
    to_hit: int = Field(default=0, ge=-30, le=50)
    mode: Mode = "normal"
    crit_on: int = Field(default=20, ge=2, le=20)
    damage: list[DamagePart] = Field(default=[], max_length=10)
    ac: int = Field(default=10, ge=0, le=60)
    defenses: Defenses = Defenses()


class AttackRequest(BaseModel):
    crit_rule: CritRule = "double_dice"
    volleys: list[Volley] = Field(min_length=1, max_length=MAX_TIMES)


@router.post("/attacks")
def roll_attacks(payload: AttackRequest, current_user: CurrentUser):
    return _rolled(resolve_attacks, payload.model_dump())


# ---------- loadouts ----------
# A loadout is one thing you roll again and again, of one of three kinds.
# Each kind keeps only its own fields (everything else sent is dropped):
#
#   attack   { toHit, count, critOn, mode, ac, damage }
#            count, ac: how many attack rolls and the AC (optional), for
#            rolling it from the dice tower (the tracker uses its targets)
#   save     { ability, dc, onSuccess, damageRoll, count, bonus, damage }
#            count, bonus: how many save and their save bonus, for rolling
#            it from the dice tower (the tracker uses the creatures picked)
#   rolls    { rolls: [{ id, label, expression, times, mode, against }] }
#
#   damage: [{ id, dice, type }]   type: "fire", … or null
#
# plus { id, name, kind, created_at, updated_at }. Kept on your profile
# (save_files/<user>/dice_loadouts/<id>.json), so every campaign has them.
# Files from before the kinds (no "kind") aren't listed.

KINDS = ("attack", "save", "rolls")
ABILITY_KEYS = ("str", "dex", "con", "int", "wis", "cha")
MODES = ("normal", "advantage", "disadvantage")
MAX_LINES = 50
MAX_DAMAGE = 10


class LoadoutBody(BaseModel):
    data: dict = Field(default_factory=dict)


def _loadouts(user):
    return _user_dir(user) / LOADOUTS_DIR


def _bad(why: str):
    raise HTTPException(status_code=400, detail=why)


def _int(value, low: int, high: int, default, what: str):
    """A whole number between low and high; empty is `default`."""
    if value is None or value == "":
        return default
    try:
        n = int(value)
    except (TypeError, ValueError):
        _bad(f"{what} has to be a number")
    return max(low, min(high, n))


def _dice(value, what: str) -> str:
    """Dice the engine can read ("" is fine: nothing written yet)."""
    text = str(value or "").strip()[:200]
    if text:
        try:
            parse(text)
        except DiceError as e:
            _bad(f"{what}: {e}")
    return text


def _line_id(value) -> str:
    return str(value or "")[:64] or new_id()


def _damage(parts) -> list:
    out = []
    for p in (parts if isinstance(parts, list) else [])[:MAX_DAMAGE]:
        p = p if isinstance(p, dict) else {}
        dice = _dice(p.get("dice"), "Damage")
        if not dice:
            continue  # an empty row is left out
        kind = str(p.get("type") or "").strip().lower()[:40] or None
        out.append({"id": _line_id(p.get("id")), "dice": dice, "type": kind})
    return out


def _clean(data: dict) -> dict:
    """What's kept of a loadout: its kind's fields, checked."""
    data = data if isinstance(data, dict) else {}
    kind = data.get("kind")
    if kind not in KINDS:
        _bad("A loadout is an attack, a save or rolls")
    rec = {"kind": kind, "name": str(data.get("name") or "").strip()[:80] or "New loadout"}
    if kind == "attack":
        rec.update(
            toHit=_int(data.get("toHit"), -30, 50, 0, "To hit"),
            count=_int(data.get("count"), 1, MAX_TIMES, 1, "Attacks"),
            critOn=_int(data.get("critOn"), 2, 20, 20, "Crit on"),
            mode=data.get("mode") if data.get("mode") in MODES else "normal",
            ac=_int(data.get("ac"), 0, 60, None, "AC"),
            damage=_damage(data.get("damage")),
        )
    elif kind == "save":
        rec.update(
            ability=data.get("ability") if data.get("ability") in ABILITY_KEYS else "dex",
            dc=_int(data.get("dc"), 1, 60, 13, "DC"),
            onSuccess="none" if data.get("onSuccess") == "none" else "half",
            damageRoll="each" if data.get("damageRoll") == "each" else "once",
            count=_int(data.get("count"), 1, MAX_TIMES, 1, "Saves"),
            bonus=_int(data.get("bonus"), -30, 50, 0, "Save bonus"),
            damage=_damage(data.get("damage")),
        )
    else:
        lines = []
        for line in (data.get("rolls") if isinstance(data.get("rolls"), list) else [])[:MAX_LINES]:
            line = line if isinstance(line, dict) else {}
            expression = _dice(line.get("expression"), str(line.get("label") or "A roll"))
            if not expression:
                continue
            lines.append({
                "id": _line_id(line.get("id")),
                "label": str(line.get("label") or "").strip()[:80],
                "expression": expression,
                "times": _int(line.get("times"), 1, MAX_TIMES, 1, "Times"),
                "mode": line.get("mode") if line.get("mode") in MODES else "normal",
                "against": _int(line.get("against"), -100, 1000, None, "Vs"),
            })
        rec["rolls"] = lines
    return rec


@router.get("/loadouts")
def list_loadouts(current_user: CurrentUser):
    return [r for r in list_records(_loadouts(current_user)) if r.get("kind") in KINDS]


@router.post("/loadouts")
def create_loadout(payload: LoadoutBody, current_user: CurrentUser):
    when = now()
    data = {**_clean(payload.data), "id": new_id(), "created_at": when, "updated_at": when}
    _write_json(record_file(_loadouts(current_user), data["id"]), data)
    return data


@router.put("/loadouts/{loadout_id}")
def save_loadout(loadout_id: str, payload: LoadoutBody, current_user: CurrentUser):
    path = record_file(_loadouts(current_user), loadout_id)
    old = read_record(path, "That loadout")
    data = {**_clean(payload.data), "id": old["id"], "created_at": old.get("created_at"), "updated_at": now()}
    _write_json(path, data)
    return data


@router.delete("/loadouts/{loadout_id}")
def delete_loadout(loadout_id: str, current_user: CurrentUser):
    path = record_file(_loadouts(current_user), loadout_id)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="That loadout is not there any more")
    path.unlink()
    return {"id": loadout_id}