"""One place for finding, reading and writing a profile's characters.

Characters are keyed by an id that never changes (a number, counted up per
profile):

    save_files/<profile>/characters.json        the list: id, name, shown in Sheets
    save_files/<profile>/characters/<id>.json   the character sheet
    save_files/<profile>/minions/<id>/          that character's minions

characters.json:

    {"next_id": 4, "characters": [{"id": 1, "name": "Thorin", "active": true}, ...]}

The name is plain data inside the sheet, copied into the list so lists like
/me can show it without opening every file. Ids are never handed out twice,
not even after a delete.

Typical use in an endpoint:

    char = get_owned_character(current_user, char_id)    # 404 if not yours
    with edit_character(current_user.name, char.id) as data:
        data["exp"] = data.get("exp", 0) + 100
    # leaving the `with` block saves the file; an error inside it saves nothing
"""

import json
import os
import threading
from collections import defaultdict
from contextlib import contextmanager
from pathlib import Path

from fastapi import HTTPException
from pydantic import BaseModel

from app import paths
from app.profiles import Profile

SAVEFILES_PATH = paths.SAVE_FILES
INDEX_FILE = "characters.json"


# ---------- paths ----------
# char_id is always an int (FastAPI checks that before the endpoint runs),
# so it is always a safe file or folder name.

def character_path(user_name: str, char_id: int) -> Path:
    return Path(SAVEFILES_PATH) / user_name / "characters" / f"{int(char_id)}.json"


def minions_dir(user_name: str, char_id: int) -> Path:
    return Path(SAVEFILES_PATH) / user_name / "minions" / str(int(char_id))


# ---------- the list (characters.json) ----------

class CharacterEntry(BaseModel):
    id: int
    name: str
    active: bool = False  # shown in Sheets


_index_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)
_index_guard = threading.Lock()


def _index_lock(user_name: str) -> threading.Lock:
    with _index_guard:
        return _index_locks[user_name.lower()]


def _index_path(user_name: str) -> Path:
    return Path(SAVEFILES_PATH) / user_name / INDEX_FILE


def _load_index(user_name: str) -> dict:
    try:
        data = json.loads(_index_path(user_name).read_text(encoding="utf-8"))
    except FileNotFoundError:
        # No list yet: start the count above any sheet already in the
        # folder, so a new character never lands on an old file.
        taken = [int(p.stem) for p in (Path(SAVEFILES_PATH) / user_name / "characters").glob("*.json") if p.stem.isdigit()]
        return {"next_id": max(taken, default=0) + 1, "characters": []}
    except (OSError, json.JSONDecodeError):
        raise HTTPException(status_code=500, detail="characters.json could not be read")
    return {"next_id": int(data.get("next_id") or 1), "characters": [c for c in data.get("characters", []) if isinstance(c, dict)]}


def _save_index(user_name: str, data: dict) -> None:
    write_character(_index_path(user_name), data)  # same temp-file-then-swap write


def list_characters(user: Profile) -> list[CharacterEntry]:
    return [CharacterEntry(**c) for c in _load_index(user.name)["characters"]]


def get_owned_character(user: Profile, char_id: int) -> CharacterEntry:
    """One of this profile's characters, or a 404."""
    for c in _load_index(user.name)["characters"]:
        if c.get("id") == char_id:
            return CharacterEntry(**c)
    raise HTTPException(status_code=404, detail="Character not found")


def add_character(user: Profile, name: str) -> CharacterEntry:
    """A new id in the list. Write the sheet next; if that fails, remove_character."""
    with _index_lock(user.name):
        data = _load_index(user.name)
        entry = {"id": data["next_id"], "name": name, "active": False}
        data["characters"].append(entry)
        data["next_id"] += 1
        _save_index(user.name, data)
    return CharacterEntry(**entry)


def update_character(user: Profile, char_id: int, **changes) -> CharacterEntry:
    """Change the list's copy of name or active."""
    with _index_lock(user.name):
        data = _load_index(user.name)
        entry = next((c for c in data["characters"] if c.get("id") == char_id), None)
        if entry is None:
            raise HTTPException(status_code=404, detail="Character not found")
        entry.update({k: v for k, v in changes.items() if k in ("name", "active")})
        _save_index(user.name, data)
    return CharacterEntry(**entry)


def remove_character(user: Profile, char_id: int) -> None:
    with _index_lock(user.name):
        data = _load_index(user.name)
        data["characters"] = [c for c in data["characters"] if c.get("id") != char_id]
        _save_index(user.name, data)


# ---------- reading and writing ----------

def read_character(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="The character file is missing")
    except (OSError, json.JSONDecodeError):
        raise HTTPException(status_code=500, detail="The character file could not be read")
    if not isinstance(data, dict):
        raise HTTPException(status_code=500, detail="The character file is not a character")
    return data


def write_character(path: Path, data: dict) -> None:
    """Write to a temp file, then swap it in, so a crash mid-write never
    leaves half a character behind (same trick as the minions router)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=4, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


# ---------- one change at a time per character ----------
# FastAPI runs several requests at once. Without a lock, a save and a
# damage click arriving together could both read the file, and the one
# that writes last would wipe out the other's change. The lock makes
# them take turns, one character at a time.

_locks: dict[tuple[str, int], threading.Lock] = defaultdict(threading.Lock)
_locks_guard = threading.Lock()


def character_lock(user_name: str, char_id: int) -> threading.Lock:
    # Ids are counted per profile, so the profile is part of the key.
    with _locks_guard:
        return _locks[(user_name.lower(), int(char_id))]


@contextmanager
def edit_character(user_name: str, char_id: int):
    """Read a character, let the caller change it, then save it.

    Check ownership first (get_owned_character): this only knows paths."""
    path = character_path(user_name, char_id)
    with character_lock(user_name, char_id):
        data = read_character(path)
        yield data
        write_character(path, data)