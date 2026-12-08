import { ABILITIES } from "./groupRollHelper";
import { modeWord, signed, simplify } from "./diceWords";

/* ═══════════════════════════════════════════════════════════════════
   loadoutFill.js — what a loadout is, and loadouts ⇄ the save / attack
   forms (GroupRoll: the tracker, the minions).

   A loadout is one thing you roll again and again, of one of three
   kinds, chosen when it's made (and changeable while editing). Each kind
   has only its own fields (backend: routers/dice.py keeps just those):

     attack   { toHit, count, critOn, mode, ac, damage }
     save     { ability, dc, onSuccess, damageRoll, count, bonus, damage }
              count (how many attack or save), ac (optional) and bonus
              (the savers' save bonus) are for rolling it from the dice
              tower. The tracker and minions don't take them: the
              creatures picked there decide (each attacked once, each
              saving with their own bonus).
     rolls    { rolls: [{ id, label, expression, times, mode, against }] }

     damage   [{ id, dice, type }]   type: "fire", … or null

   plus { id, name, kind }.

   fillFrom(loadout) takes an attack or a save loadout into its form, and
   says what it couldn't find. loadoutFrom(form) goes the other way: the
   form you filled in, kept as a loadout.
   ═══════════════════════════════════════════════════════════════════ */

const asList = (v) => (Array.isArray(v) ? v : []);
const uid = () => crypto.randomUUID();

export const KINDS = [
  { value: "attack", label: "Attack", many: "Attacks" },
  { value: "save", label: "Save", many: "Saves" },
  { value: "rolls", label: "Rolls", many: "Rolls" },
];

export const newDamage = (type = null) => ({ id: uid(), dice: "", type });
export const newRollLine = () => ({ id: uid(), label: "", expression: "", times: 1, mode: "normal", against: null });

// A new loadout of a kind, with everything set to something sensible.
export function newLoadout(kind, name) {
  if (kind === "attack") return { kind, name: name || "New attack", toHit: 5, count: 1, critOn: 20, mode: "normal", ac: null, damage: [newDamage("piercing")] };
  if (kind === "save") return { kind, name: name || "New save", ability: "dex", dc: 13, onSuccess: "half", damageRoll: "once", count: 1, bonus: 0, damage: [newDamage("fire")] };
  return { kind: "rolls", name: name || "New rolls", rolls: [newRollLine()] };
}

/* Another kind for the same loadout (while editing): the name stays, and
   what attacks and saves share: the damage and how many. Going to or from rolls,
   each damage becomes a roll and back. */
export function switchKind(loadout, kind) {
  if (loadout.kind === kind) return loadout;
  const base = { ...newLoadout(kind, loadout.name), id: loadout.id };
  if (kind === "rolls") {
    const lines = asList(loadout.damage)
      .filter((d) => d.dice)
      .map((d) => ({ ...newRollLine(), label: d.type ? `${d.type[0].toUpperCase()}${d.type.slice(1)}` : "Damage", expression: d.dice }));
    return lines.length ? { ...base, rolls: lines } : base;
  }
  const damage =
    loadout.kind === "rolls"
      ? asList(loadout.rolls).filter((r) => r.expression).map((r) => ({ ...newDamage(), dice: r.expression }))
      : asList(loadout.damage);
  const count = loadout.kind === "rolls" ? {} : { count: loadout.count ?? 1 };
  return damage.length ? { ...base, ...count, damage } : { ...base, ...count };
}

// Ready to edit: at least one empty row to write in.
export function forEditing(loadout) {
  const copy = structuredClone(loadout);
  if (copy.kind === "rolls") {
    if (!asList(copy.rolls).length) copy.rolls = [newRollLine()];
  } else if (!asList(copy.damage).length) {
    copy.damage = [newDamage(copy.kind === "save" ? "fire" : "piercing")];
  }
  return copy;
}

// Ready to save: every dice line added up ("1d6+2+1d6" → "2d6+2").
export function tidied(loadout) {
  const out = { ...loadout };
  if (out.kind === "rolls") out.rolls = asList(out.rolls).map((r) => ({ ...r, expression: simplify(r.expression) }));
  else out.damage = asList(out.damage).map((d) => ({ ...d, dice: simplify(d.dice) }));
  return out;
}

/* ─── in words ───────────────────────────────────────────────────── */

const abilityLabel = (key) => ABILITIES.find((a) => a.key === key)?.label || "";

// "1d8+3 piercing + 1d6 fire"
export const damageText = (loadout) =>
  asList(loadout?.damage)
    .filter((d) => d.dice)
    .map((d) => `${d.dice}${d.type ? ` ${d.type}` : ""}`)
    .join(" + ");

// "+5 to hit · 10 attacks · crit on 19 · advantage" / "DEX save DC 15 · half on a success" / "3 rolls"
export function loadoutWords(loadout) {
  if (!loadout) return "";
  if (loadout.kind === "attack") {
    return [
      `${signed(loadout.toHit ?? 0)} to hit`,
      `${loadout.count ?? 1} ${(loadout.count ?? 1) === 1 ? "attack" : "attacks"}`,
      (loadout.critOn ?? 20) < 20 ? `crit on ${loadout.critOn}` : "",
      modeWord(loadout.mode),
      loadout.ac != null ? `vs AC ${loadout.ac}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (loadout.kind === "save") {
    return [
      `${abilityLabel(loadout.ability)} save DC ${loadout.dc}`,
      (loadout.count ?? 1) > 1 || loadout.bonus ? `${loadout.count ?? 1} ${(loadout.count ?? 1) === 1 ? "save" : "saves"} at ${signed(loadout.bonus ?? 0)}` : "",
      loadout.onSuccess === "none" ? "nothing on a success" : "half on a success",
      loadout.damageRoll === "each" ? "a roll each" : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const n = asList(loadout.rolls).length;
  return `${n} ${n === 1 ? "roll" : "rolls"}`;
}

/* ─── loadouts ⇄ the save / attack forms ─────────────────────────── */

/* An attack or save loadout → { form: { label, rows, ability, dc,
   onSuccess, damageRoll, toHit, critOn, mode }, missing: [...] }.
   Not how many, nor an AC or a save bonus: there, the creatures picked
   decide (each attacked once — "attacks each" can be raised in the form). */
export function fillFrom(loadout) {
  const form = { label: loadout?.name || "" };
  const missing = [];
  const damage = asList(loadout?.damage).filter((d) => String(d.dice || "").trim());
  if (damage.length) {
    form.rows = damage.map((d) => ({ id: uid(), dice: d.dice, type: d.type || null, given: null }));
    if (damage.some((d) => !d.type)) missing.push("damage type");
  } else missing.push("damage");

  if (loadout?.kind === "save") {
    Object.assign(form, { ability: loadout.ability, dc: loadout.dc, onSuccess: loadout.onSuccess, damageRoll: loadout.damageRoll });
  } else {
    Object.assign(form, { toHit: loadout?.toHit ?? 0, critOn: loadout?.critOn ?? 20, mode: loadout?.mode || "normal" });
  }
  return { form, missing };
}

// The form → a new loadout. Rows typed in "rolled at the table" are left out.
export function loadoutFrom({ kind, label, rows, ability, dc, onSuccess, damageRoll, toHit, count, critOn, mode }) {
  const damage = asList(rows)
    .filter((r) => String(r.dice || "").trim())
    .map((r) => ({ id: uid(), dice: String(r.dice).trim(), type: r.type || null }));
  const name = String(label || "").trim() || (kind === "save" ? "Save" : "Attack");
  if (kind === "save") return { kind: "save", name, ability, dc, onSuccess, damageRoll, count: 1, bonus: 0, damage };
  return { kind: "attack", name, toHit, count, critOn, mode: mode || "normal", ac: null, damage };
}
