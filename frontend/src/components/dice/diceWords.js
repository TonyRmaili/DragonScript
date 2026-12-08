/* diceWords.js — small helpers shared by the dice tower and its bridges:
   how rolls and results are written, and building dice expressions. */

const asList = (v) => (Array.isArray(v) ? v : []);

export const MODES = [
  { value: "normal", label: "normal" },
  { value: "advantage", label: "adv" },
  { value: "disadvantage", label: "dis" },
];
export const modeWord = (mode) => (mode === "advantage" ? "advantage" : mode === "disadvantage" ? "disadvantage" : "");

export const DICE = [4, 6, 8, 10, 12, 20, 100];

// Up to this many dice a roll shows each one; more, and it shows how many of each face.
export const DICE_LIMIT_SHOWN = 40;

export const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);

// "14 fire, 3 cold" (types with 0 left out)
export const damageWords = (byType) =>
  Object.entries(byType || {})
    .filter(([, n]) => n > 0)
    .map(([t, n]) => `${n} ${t === "untyped" ? "" : t}`.trim())
    .join(", ");

export const total = (byType) => Object.values(byType || {}).reduce((a, b) => a + b, 0);

/* Shift-clicking a die in the tray adds it to what's written.
   "" → "1d6", "1d6" → "2d6", "2d6+3" → "3d6+3", "1d20+5" → "1d20+5+1d6". */
export function addDie(expression, sides) {
  const text = String(expression || "").trim();
  if (!text) return `1d${sides}`;
  const re = new RegExp(`(^|[+-])\\s*(\\d*)d${sides}(?![0-9%])(?!k)`, "i");
  const m = text.match(re);
  if (m) {
    const count = (parseInt(m[2], 10) || 1) + 1;
    return text.replace(re, `${m[1]}${count}d${sides}`);
  }
  return `${text}+1d${sides}`;
}

/* The number fields under the tray work on the line itself, on its last
   part (the last die and what comes after it: "3d6+1" in "2d4+3+3d6+1"):
     how many dice   the last die written: "3" in "1d20+3d12+5" (4d6kh3: 4)
     modifier        the flat number at the very end: "+5"
   so the fields and the typed line never disagree. "+ more dice" leaves
   that part as it is and starts a new one after it (appendPart). */

// "1d20", "3d12", "d%": a die term, not part of another word ("kh3" isn't one).
const DIE_TERM = /(?<![\w%])(\d*)d(\d+|%)/gi;
// The flat number at the end. "1d6-1d4" has none: that 4 belongs to a die.
const TRAILING = /\s*([+-])\s*(\d+)\s*$/;

// The last die in a line: { at, length, count, sides, raw } or null.
export function lastDie(expression) {
  let last = null;
  for (const m of String(expression || "").matchAll(DIE_TERM)) last = m;
  if (!last) return null;
  return { at: last.index, length: last[0].length, count: parseInt(last[1], 10) || 1, sides: last[2] === "%" ? 100 : Number(last[2]), raw: last[2] };
}

// "1d20+5" → 5, "2d6-1" → -1, "8d6" → 0
export function modifierOf(expression) {
  const m = String(expression || "").match(TRAILING);
  return m ? (m[1] === "-" ? -1 : 1) * Number(m[2]) : 0;
}

// A new modifier at the end ("1d20+5", 3 → "1d20+3"; 0 takes it away).
// With no dice yet it needs one to add to: a d`sides`.
export function withModifier(expression, mod, sides = 20) {
  const base = String(expression || "").replace(TRAILING, "").trim() || `1d${sides}`;
  return mod ? `${base}${signed(mod)}` : base;
}

// A new count for the last die ("1d12+5", 3 → "3d12+5"). With no dice
// yet: that many d`sides`.
export function withCount(expression, count, sides = 20) {
  const text = String(expression || "").trim();
  const die = lastDie(text);
  if (!die) return withModifier(`${count}d${sides}`, modifierOf(text), sides);
  return `${text.slice(0, die.at)}${count}d${die.raw}${text.slice(die.at + die.length)}`;
}

/* Clicking a die in the tray: that die, once, in place of the last
   part's die, keeping the modifier ("2d4+3+2d6+1", d12 → "2d4+3+1d12+1").
   Clicking the die that's already there adds one more ("1d12+3" →
   "2d12+3"). Mixing dice is addDie (shift-click) or "+ more dice". */
export function chooseDie(expression, sides) {
  const text = String(expression || "").trim();
  const die = lastDie(text);
  if (die && die.sides === sides) return withCount(text, die.count + 1, sides);
  const head = die ? text.slice(0, die.at) : ""; // the parts before the last one, with their "+"
  return withModifier(`${head}1d${sides}`, modifierOf(text), sides);
}

// A new part after what's written ("2d4+3", "1d6" → "2d4+3+1d6").
export const appendPart = (expression, part) => {
  const text = String(expression || "").trim();
  return text ? `${text}+${part}` : part;
};

/* A line added up: the same dice together, every flat number in one,
   at the end. "1d6+1d8+2+1d10+2+1d6+1d6" → "3d6+1d8+1d10+4".
     - dice keep the order they first appear in
     - taken-away dice stay apart from added ones ("2d6-1d6" stays: two
       added and one taken away don't roll like one die)
     - keep-highest / keep-lowest dice (4d6kh3) are left as they are
   A line the dice engine wouldn't read (half typed, a typo) comes back
   unchanged; the engine says what's wrong when it's rolled. The same
   terms as the engine reads (backend/app/dice/engine.py). */
const TERM = /([+-])?(?:(\d*)d(\d+|%)(?:(kh|kl)(\d+))?|(\d+))/y;

export function simplify(expression) {
  const text = String(expression || "").replace(/\s+/g, "").toLowerCase(); // the engine reads any case
  if (!text) return "";
  const parts = []; // { key, sign, count, raw, keep } in first-seen order
  const byKey = new Map();
  let flat = 0;
  let at = 0;
  while (at < text.length) {
    TERM.lastIndex = at;
    const m = TERM.exec(text);
    if (!m || m[0] === "" || (at > 0 && !m[1])) return String(expression).trim(); // not a line we can read
    at = TERM.lastIndex;
    const sign = m[1] === "-" ? -1 : 1;
    if (m[6] != null) {
      flat += sign * Number(m[6]);
      continue;
    }
    const count = m[2] === "" ? 1 : Number(m[2]);
    if (m[4]) {
      parts.push({ key: null, sign, text: `${count}d${m[3]}${m[4]}${m[5]}` });
      continue;
    }
    const key = `${sign}d${m[3]}`;
    const known = byKey.get(key);
    if (known) known.count += count;
    else {
      const part = { key, sign, count, raw: m[3] };
      byKey.set(key, part);
      parts.push(part);
    }
  }
  let out = parts
    .map((p, i) => {
      const body = p.key ? `${p.count}d${p.raw}` : p.text;
      return p.sign < 0 ? `-${body}` : i === 0 ? body : `+${body}`;
    })
    .join("");
  if (flat) out = out ? `${out}${signed(flat)}` : String(flat);
  return out || "0";
}

// How many dice a free-roll result holds (all its times).
export const diceCount = (line) => asList(line?.results).reduce((n, r) => n + asList(r.terms).reduce((m, t) => m + asList(t.rolls).length, 0), 0);

// "1×3 2×5 …" — for big rolls, faces instead of every die.
export function facesOf(line) {
  const faces = {};
  for (const r of asList(line?.results)) {
    for (const t of asList(r.terms)) {
      for (const [face, n] of Object.entries(t.faces || {})) faces[face] = (faces[face] || 0) + n;
    }
  }
  return Object.entries(faces)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([face, n]) => ({ face: Number(face), n }));
}

// A d20 for a save or an attack: "17" or "17 / 4" with advantage (the kept one first).
export const d20Words = (d) => {
  const rolls = asList(d?.rolls);
  if (rolls.length < 2) return String(d?.natural ?? "—");
  const other = rolls[0] === d.natural ? rolls[1] : rolls[0];
  return `${d.natural} / ${other}`;
};

export const RESULT_WORD = { hit: "hit", crit: "crit", miss: "miss", fumble: "natural 1" };

/* "vs": how many of a roll's results reach a number (an AC, a DC).
   The natural d20 counts when the roll has one: a 20 always reaches,
   a 1 never does — like attacks. → { reached, of, twenties, ones } */
export const naturalD20 = (result) => {
  const t = asList(result?.terms).find((x) => x.kind === "dice" && x.sides === 20);
  if (!t) return null;
  const kept = asList(t.rolls).filter((_, i) => t.kept?.[i] !== false);
  return kept.length === 1 ? kept[0] : null;
};

export function reachCount(line) {
  const results = asList(line?.results);
  let reached = 0, twenties = 0, ones = 0;
  for (const r of results) {
    const nat = naturalD20(r);
    if (nat === 20) twenties += 1;
    if (nat === 1) ones += 1;
    if (nat === 20 || (nat !== 1 && r.total >= line.against)) reached += 1;
  }
  return { reached, of: results.length, twenties, ones };
}