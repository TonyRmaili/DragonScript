import { DEFAULT_SOURCE, shownSource } from "../catalogueHelpers";
import { formatCR, monsterTypes } from "./monsterHelpers";

/* The monster catalogue for anything that lets you pick a monster from it
   (minions on a character, monsters in a campaign). The store keeps one
   flat list: the shipped monsters, then the user's own (marked `_mine`). */

// A key that tells two monsters apart: every monster has an id.
export const catalogueMonsterKey = (m) => (m?._mine ? `mine#${m?.id}` : m?.id);

// Every monster once (your own copy wins if an id ever turned up twice).
export function allCatalogueMonsters(monsters) {
  const byKey = new Map();
  for (const m of Array.isArray(monsters) ? monsters : []) {
    if (!m?.name) continue;
    const key = catalogueMonsterKey(m);
    const seen = byKey.get(key);
    if (!seen || (!seen._mine && m._mine)) byKey.set(key, m);
  }
  return [...byKey.values()];
}

// Where a monster comes from, in words: "SRD 5.2", or "yours · Homebrew".
export const monsterOrigin = (m) => (m?._mine ? `yours · ${m.source || DEFAULT_SOURCE}` : shownSource(m));

// "CR 1/4 · Medium Undead" — a short line under a name.
export const monsterSummary = (m) => {
  const size = (m?.size || []).map((s) => s[0].toUpperCase() + s.slice(1)).join("/");
  const type = monsterTypes(m).join("/");
  return [formatCR(m), [size, type].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
};
