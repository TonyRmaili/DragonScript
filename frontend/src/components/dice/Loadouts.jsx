import React, { useEffect, useState } from "react";
import useDiceStore from "../../store/DiceStore";
import { INK, InkButton, InkNumber, InkRemove, InkSelect, InkText, SubHeading } from "../../styles/parchment";
import { addBtn, chipBtn, dangerBtn } from "../../styles/parchmentForm";
import { DAMAGE_TYPES } from "../../utils/Constants";
import DiceBuilder from "./DiceBuilder";
import { MODES, modeWord } from "./diceWords";
import { ABILITIES, partsOf } from "./groupRollHelper";
import { KINDS, damageText, forEditing, loadoutWords, newDamage, newLoadout, newRollLine, switchKind, tidied } from "./loadoutFill";

/* ═══════════════════════════════════════════════════════════════════
   Loadouts — the dice tower's saved loadouts (what one is: loadoutFill.js).

   The list shows them by kind: Attacks · Saves · Rolls. "+ attack",
   "+ save", "+ rolls" make a new one of that kind. A chosen one:

     attack   how many attacks against what AC: every attack is rolled,
              damage only on hits, crits doubled
              (DiceStore.attacks → engine.resolve_attacks)
     save     how many save, at what bonus, against its DC: who passes,
              who fails, and what each takes (DiceStore.saves)
     rolls    roll one line, or them all, each so many times

   The amounts (how many, the AC, the save bonus, ×) start at what the
   loadout keeps and can be changed beside the roll button, for now only:
   that's not saved (the editor changes what's kept).

   Editing changes a copy (`draft`), checked and saved whole on "done".
   Clicking into a dice field puts the dice tray under it (one tray at a
   time, under the field last clicked).
   ═══════════════════════════════════════════════════════════════════ */

const asList = (v) => (Array.isArray(v) ? v : []);
const TYPES = DAMAGE_TYPES.map((t) => t.toLowerCase());
const NO_DEFENSES = { resistances: [], immunities: [], vulnerabilities: [] };
const label = `text-sm italic ${INK.faded}`;
const group = "inline-flex items-baseline gap-x-2 whitespace-nowrap";
const smallCaps = `text-[10px] font-semibold uppercase tracking-[0.18em] ${INK.faded}`;

function remembered(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* fine without it */
  }
}

/* ─── editing ────────────────────────────────────────────────────── */

// A dice line to write in; clicking into it brings the tray under it.
function DiceField({ value, onChange, onFocus, placeholder, className = "" }) {
  return (
    <InkText
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      placeholder={placeholder}
      aria-label="Dice"
      title="Type the dice, or use the tray that opens below"
      className={`h-7 ${className}`}
    />
  );
}

// The tray, under the field it's for.
const Tray = ({ value, onChange }) => (
  <div className="mb-2 mt-1 border-l-2 border-rubric/30 pl-3">
    <DiceBuilder small value={value} onChange={onChange} />
  </div>
);

function DamageEditor({ damage, onChange, tray, setTray }) {
  const change = (id, patch) => onChange(damage.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  return (
    <div>
      <p className={smallCaps}>Damage</p>
      {damage.map((d) => {
        const key = `d:${d.id}`;
        return (
          <div key={d.id}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1">
              <DiceField value={d.dice} onChange={(dice) => change(d.id, { dice })} onFocus={() => setTray(key)} placeholder="1d8+3" className="w-32" />
              <InkSelect value={d.type || ""} onChange={(e) => change(d.id, { type: e.target.value || null })} aria-label="Damage type" className="h-7 text-sm">
                <option value="">no damage type</option>
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </InkSelect>
              {damage.length > 1 && <InkRemove onClick={() => onChange(damage.filter((x) => x.id !== d.id))} label="Remove this damage" />}
            </div>
            {tray === key && <Tray value={d.dice} onChange={(dice) => change(d.id, { dice })} />}
          </div>
        );
      })}
      <button type="button" onClick={() => onChange([...damage, newDamage()])} className={addBtn}>
        + another damage type
      </button>
    </div>
  );
}

function AttackFields({ draft, change }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
      <span className={group}>
        <span className={label}>to hit</span>
        <InkNumber value={draft.toHit} min={-30} max={50} fallback={0} onChange={(v) => change({ toHit: v ?? 0 })} aria-label="To hit" className="h-7 w-12" />
      </span>
      <span className={group} title="How many attack rolls when you roll it from the dice tower: 10 archers shooting = 10. In the tracker, the targets you pick decide: one attack at each.">
        <span className={label}>attacks</span>
        <InkNumber value={draft.count} min={1} max={1000} fallback={1} onChange={(v) => change({ count: v ?? 1 })} aria-label="How many attacks" className="h-7 w-12" />
      </span>
      <span className={group}>
        <span className={label}>crit on</span>
        <InkNumber value={draft.critOn} min={2} max={20} fallback={20} onChange={(v) => change({ critOn: v ?? 20 })} aria-label="Crit on" className="h-7 w-10" />
      </span>
      <InkSelect value={draft.mode} onChange={(e) => change({ mode: e.target.value })} aria-label="Advantage" className="h-7 text-sm">
        {MODES.map((m) => (
          <option key={m.value} value={m.value}>
            {m.value === "normal" ? "normal" : m.value}
          </option>
        ))}
      </InkSelect>
      <span className={group} title="Optional: the AC it's rolled against from the dice tower (the tracker uses the targets' own)">
        <span className={label}>vs AC</span>
        <InkNumber value={draft.ac} min={0} max={60} onChange={(v) => change({ ac: v })} placeholder="—" aria-label="AC" className="h-7 w-10" />
      </span>
    </p>
  );
}

function SaveFields({ draft, change }) {
  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
        <span className={group}>
          {ABILITIES.map((ab) => (
            <button key={ab.key} type="button" onClick={() => change({ ability: ab.key })} className={chipBtn(draft.ability === ab.key)} title={ab.name}>
              {ab.label}
            </button>
          ))}
        </span>
        <span className={group}>
          <span className={label}>DC</span>
          <InkNumber value={draft.dc} min={1} max={60} fallback={13} onChange={(v) => change({ dc: v ?? 13 })} aria-label="Save DC" className="h-7 w-10" />
        </span>
        <span className={group} title="How many save when you roll it from the dice tower: 10 goblins in the blast = 10. In the tracker, everyone you pick saves.">
          <span className={label}>saves</span>
          <InkNumber value={draft.count ?? 1} min={1} max={1000} fallback={1} onChange={(v) => change({ count: v ?? 1 })} aria-label="How many save" className="h-7 w-12" />
        </span>
        <span className={group} title="Their save bonus when you roll it from the dice tower. In the tracker, each creature uses its own.">
          <span className={label}>at</span>
          <InkNumber value={draft.bonus ?? 0} min={-30} max={50} fallback={0} onChange={(v) => change({ bonus: v ?? 0 })} aria-label="Save bonus" className="h-7 w-10" />
        </span>
      </p>
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span className={group}>
          <span className={label}>on a success</span>
          <button type="button" onClick={() => change({ onSuccess: "half" })} className={chipBtn(draft.onSuccess === "half")}>
            half
          </button>
          <button type="button" onClick={() => change({ onSuccess: "none" })} className={chipBtn(draft.onSuccess === "none")}>
            nothing
          </button>
        </span>
        <span className={group}>
          <span className={label}>damage</span>
          <button type="button" onClick={() => change({ damageRoll: "once" })} className={chipBtn(draft.damageRoll === "once")} title="One roll for everyone, as the rules say">
            one roll for all
          </button>
          <button type="button" onClick={() => change({ damageRoll: "each" })} className={chipBtn(draft.damageRoll === "each")}>
            a roll each
          </button>
        </span>
      </p>
    </div>
  );
}

function RollsEditor({ rolls, onChange, tray, setTray }) {
  const change = (id, patch) => onChange(rolls.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div>
      {rolls.map((r) => {
        const key = `r:${r.id}`;
        return (
          <div key={r.id}>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-1">
              <InkText value={r.label} onChange={(e) => change(r.id, { label: e.target.value })} placeholder="name, e.g. Hit dice" aria-label="Name of the roll" className="h-7 w-36" />
              <DiceField value={r.expression} onChange={(expression) => change(r.id, { expression })} onFocus={() => setTray(key)} placeholder="1d8+2" className="w-28" />
              <span className={label}>×</span>
              <InkNumber value={r.times} min={1} max={1000} fallback={1} onChange={(v) => change(r.id, { times: v ?? 1 })} aria-label="How many times" className="h-7 w-12" />
              <InkSelect value={r.mode} onChange={(e) => change(r.id, { mode: e.target.value })} aria-label="Advantage" className="h-7 text-sm">
                {MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </InkSelect>
              <span className={label} title="Count how many reach an AC or DC">
                vs
              </span>
              <InkNumber value={r.against} onChange={(v) => change(r.id, { against: v })} placeholder="—" aria-label="Against (AC or DC)" className="h-7 w-10" />
              {rolls.length > 1 && <InkRemove onClick={() => onChange(rolls.filter((x) => x.id !== r.id))} label="Remove this roll" />}
            </div>
            {tray === key && <Tray value={r.expression} onChange={(expression) => change(r.id, { expression })} />}
          </div>
        );
      })}
      <button type="button" onClick={() => onChange([...rolls, newRollLine()])} className={addBtn}>
        + roll
      </button>
    </div>
  );
}

/* ─── a chosen loadout, to roll ──────────────────────────────────── */

// times(line) / setTimes(line, n): how many times, for now (the panel keeps it).
function RollsView({ loadout, onRoll, times, setTimes }) {
  const lines = asList(loadout.rolls).filter((r) => r.expression);
  const now = (line) => ({ ...line, times: times(line) });
  return (
    <div>
      {lines.map((line) => (
        <div key={line.id} className="flex items-baseline gap-3">
          <button type="button" onClick={() => onRoll([now(line)], loadout.name)} className="group flex min-w-0 flex-1 items-baseline gap-3 py-1 text-left" title="Roll it">
            <span className={`text-sm ${INK.rubric} opacity-60 group-hover:opacity-100`}>▸</span>
            <span className="text-[15px] group-hover:underline group-hover:decoration-dotted group-hover:underline-offset-4">{line.label || line.expression}</span>
            {line.label && <span className={label}>{line.expression}</span>}
            {modeWord(line.mode) && <span className={`text-xs italic ${INK.rubric}`}>{modeWord(line.mode)}</span>}
            {line.against != null && <span className={label}>vs {line.against}</span>}
          </button>
          <span className={group} title="How many times, this time (the loadout keeps its own)">
            <span className={label}>×</span>
            <InkNumber value={times(line)} min={1} max={1000} fallback={1} onChange={(v) => setTimes(line, v ?? 1)} aria-label={`How many times: ${line.label || line.expression}`} className="h-7 w-12" />
          </span>
        </div>
      ))}
      {lines.length > 1 && (
        <p className="mt-1">
          <InkButton active onClick={() => onRoll(lines.map(now), loadout.name)}>
            roll them all
          </InkButton>
        </p>
      )}
    </div>
  );
}

/* ─── the panel ──────────────────────────────────────────────────── */

export default function Loadouts({ onRoll }) {
  const loadouts = useDiceStore((s) => s.loadouts);
  const problem = useDiceStore((s) => s.problem);
  const store = useDiceStore;
  const [chosen, setChosen] = useState(() => remembered("dice.loadout"));
  // While editing you change a copy (`draft`); nothing is checked or saved
  // until "done", so "1d" on the way to "1d6+3" is fine.
  const [draft, setDraft] = useState(null);
  const [draftProblem, setDraftProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [tray, setTray] = useState(null); // the dice field the tray is under: "d:<id>" | "r:<id>"
  // Rolling from here: amounts changed for now ("<loadout id>:ac", "<line id>:times", …), what went wrong.
  const [over, setOver] = useState({});
  const [busy, setBusy] = useState(false);
  const [rollProblem, setRollProblem] = useState(null);
  const editing = draft !== null;

  useEffect(() => {
    if (!loadouts) store.getState().fetchLoadouts();
  }, [loadouts, store]);

  const stopEditing = () => {
    setDraft(null);
    setDraftProblem(null);
    setTray(null);
  };
  const choose = (id) => {
    setChosen(id);
    remember("dice.loadout", id);
    setRollProblem(null);
    stopEditing();
  };
  const saved = asList(loadouts).find((l) => l.id === chosen) || null;
  const current = editing ? draft : saved;
  const change = (patch) => setDraft((d) => (d ? { ...d, ...patch } : d));

  // "done": every dice line added up, the whole loadout saved; one the dice can't read keeps you editing.
  const done = async () => {
    const rec = tidied(draft);
    setSaving(true);
    const res = await store.getState().saveLoadout(rec);
    setSaving(false);
    if (!res.ok) {
      setDraft(rec);
      setDraftProblem(`Not saved — ${res.message}. Fix that and press done again.`);
      return false;
    }
    stopEditing();
    return true;
  };
  // Leaving one loadout for another while editing saves it first.
  const pick = async (id) => {
    if (editing && !(await done())) return;
    choose(current?.id === id ? null : id);
  };

  const create = async (kind) => {
    if (editing && !(await done())) return;
    const same = asList(loadouts).filter((l) => l.kind === kind).length;
    const name = `${KINDS.find((k) => k.value === kind).label} ${same + 1}`;
    const res = await store.getState().createLoadout(newLoadout(kind, name));
    if (res.ok) {
      choose(res.loadout.id);
      setDraft(forEditing(res.loadout));
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete the loadout ${saved?.name || current.name}?`)) return;
    const res = await store.getState().removeLoadout(current.id);
    if (res.ok) choose(null);
  };

  // Every attack rolled against the AC; damage only on hits, crits doubled.
  const rollAttack = async (l, ac) => {
    setBusy(true);
    const res = await store.getState().attacks(
      {
        crit_rule: "double_dice",
        volleys: [{ key: "tower", name: l.name, count: l.count, to_hit: l.toHit, mode: l.mode, crit_on: l.critOn, damage: partsOf(l.damage), ac, defenses: NO_DEFENSES }],
      },
      { source: "Dice tower", label: l.name }
    );
    setBusy(false);
    setRollProblem(res.ok ? null : res.message);
  };
  // So many save against the DC, all at one bonus; what each takes.
  const rollSaves = async (l, count, bonus) => {
    setBusy(true);
    const targets = Array.from({ length: count }, (_, i) => ({
      key: `save-${i + 1}`,
      name: count > 1 ? `#${i + 1}` : l.name,
      save_bonus: bonus,
      mode: "normal",
      given: null,
      defenses: NO_DEFENSES,
    }));
    const res = await store.getState().saves(
      { dc: l.dc, on_success: l.onSuccess, damage: partsOf(l.damage), damage_roll: l.damageRoll, targets },
      { source: "Dice tower", label: `${l.name} · ${ABILITIES.find((a) => a.key === l.ability)?.label || ""} save` }
    );
    setBusy(false);
    setRollProblem(res.ok ? null : res.message);
  };

  // An amount for now, or the loadout's own.
  const amount = (key, kept) => (key in over ? over[key] : kept);
  const setAmount = (key, v) => setOver((o) => ({ ...o, [key]: v }));
  const id = current?.id;
  const ac = current ? amount(`${id}:ac`, current.ac ?? null) : null;
  const count = current ? amount(`${id}:count`, current.count ?? 1) : 1;
  const bonus = current ? amount(`${id}:bonus`, current.bonus ?? 0) : 0;
  const forNow = "for this roll only: the loadout keeps its own";

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <SubHeading>Loadouts</SubHeading>
        <span className="flex items-baseline gap-x-3">
          <span className={`text-xs italic ${INK.faint}`}>new</span>
          {KINDS.map((k) => (
            <button key={k.value} type="button" onClick={() => create(k.value)} className={addBtn}>
              + {k.label.toLowerCase()}
            </button>
          ))}
        </span>
      </div>
      {problem && <p className={`mb-1 text-sm italic ${INK.rubric}`}>{problem}</p>}

      {loadouts === null ? (
        <p className={`text-sm italic ${INK.faint}`}>Fetching…</p>
      ) : loadouts.length === 0 ? (
        <p className={`text-sm italic ${INK.faint}`}>
          None yet. A loadout is something you roll again and again: an attack ("Shortbow: +5 to hit, 10 attacks, 1d8+3 piercing"), a save
          ("Fireball: DEX DC 15, 8d6 fire, half on a success") or a set of rolls ("Hit dice").
        </p>
      ) : (
        <>
          {/* the list, by kind */}
          <div className="mb-3 space-y-1">
            {KINDS.map((k) => {
              const list = loadouts.filter((l) => l.kind === k.value);
              if (!list.length) return null;
              return (
                <p key={k.value} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className={`w-16 shrink-0 text-xs italic ${INK.faint}`}>{k.many}</span>
                  {list.map((l) => (
                    <button key={l.id} type="button" onClick={() => pick(l.id)} className={chipBtn(current?.id === l.id)}>
                      {current?.id === l.id ? current.name || "—" : l.name}
                    </button>
                  ))}
                </p>
              );
            })}
          </div>

          {current && !editing && (
            <div className="border-t border-rule/20 pt-2">
              <p className={`text-sm italic ${INK.rubric}`}>{loadoutWords(current)}</p>
              {current.kind !== "rolls" && <p className="text-[15px]">{damageText(current) || <span className={`italic ${INK.faint}`}>no damage</span>}</p>}

              {current.kind === "attack" && (
                <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className={group} title={`How many attacks, ${forNow}`}>
                    <InkNumber value={count} min={1} max={1000} fallback={1} onChange={(v) => setAmount(`${id}:count`, v ?? 1)} aria-label="How many attacks" className="h-8 w-12 text-lg" />
                    <span className={label}>{count === 1 ? "attack" : "attacks"}</span>
                  </span>
                  <span className={group} title={`The AC, ${forNow}`}>
                    <span className={label}>vs AC</span>
                    <InkNumber value={ac} min={0} max={60} onChange={(v) => setAmount(`${id}:ac`, v)} placeholder="—" aria-label="AC to roll against" className="h-8 w-12 text-lg" />
                  </span>
                  <InkButton active onClick={() => rollAttack({ ...current, count }, ac)} disabled={ac == null || busy} title={ac == null ? "Type the AC first" : undefined}>
                    {busy ? "rolling…" : "roll"}
                  </InkButton>
                  <InkButton onClick={() => setDraft(forEditing(saved))}>edit</InkButton>
                </p>
              )}

              {current.kind === "save" && (
                <>
                  <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className={group} title={`How many save, ${forNow}`}>
                      <InkNumber value={count} min={1} max={1000} fallback={1} onChange={(v) => setAmount(`${id}:count`, v ?? 1)} aria-label="How many save" className="h-8 w-12 text-lg" />
                      <span className={label}>{count === 1 ? "save" : "saves"} at</span>
                      <InkNumber value={bonus} min={-30} max={50} fallback={0} onChange={(v) => setAmount(`${id}:bonus`, v ?? 0)} aria-label="Save bonus" className="h-8 w-12 text-lg" />
                    </span>
                    <span className={label}>vs DC {current.dc}</span>
                    <InkButton active onClick={() => rollSaves(current, count, bonus)} disabled={busy}>
                      {busy ? "rolling…" : "roll"}
                    </InkButton>
                    <InkButton onClick={() => setDraft(forEditing(saved))}>edit</InkButton>
                  </p>
                  <p className={`mt-1 text-xs italic ${INK.faint}`}>In the tracker, everyone you pick saves, each with their own bonus.</p>
                </>
              )}

              {current.kind === "rolls" && (
                <>
                  <RollsView
                    loadout={current}
                    onRoll={onRoll}
                    times={(line) => amount(`${line.id}:times`, line.times ?? 1)}
                    setTimes={(line, v) => setAmount(`${line.id}:times`, v)}
                  />
                  <p className="mt-1">
                    <InkButton onClick={() => setDraft(forEditing(saved))}>edit</InkButton>
                  </p>
                </>
              )}
              {rollProblem && <p className={`mt-1 text-sm italic ${INK.rubric}`}>{rollProblem}</p>}
            </div>
          )}

          {current && editing && (
            <div className="space-y-3 border-t border-rule/20 pt-2">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                <InkText value={current.name} onChange={(e) => change({ name: e.target.value })} aria-label="Loadout name" className="h-8 w-full max-w-xs text-lg" />
                <span className={group}>
                  {KINDS.map((k) => (
                    <button
                      key={k.value}
                      type="button"
                      onClick={() => {
                        setDraft((d) => forEditing(switchKind(d, k.value)));
                        setTray(null);
                      }}
                      className={chipBtn(current.kind === k.value)}
                      title={`Make it ${k.value === "rolls" ? "a set of rolls" : `a ${k.value}`} (the name and the dice stay)`}
                    >
                      {k.label.toLowerCase()}
                    </button>
                  ))}
                </span>
              </div>

              {current.kind === "attack" && <AttackFields draft={current} change={change} />}
              {current.kind === "save" && <SaveFields draft={current} change={change} />}
              {current.kind === "rolls" ? (
                <RollsEditor rolls={asList(current.rolls)} onChange={(rolls) => change({ rolls })} tray={tray} setTray={setTray} />
              ) : (
                <DamageEditor damage={asList(current.damage)} onChange={(damage) => change({ damage })} tray={tray} setTray={setTray} />
              )}

              {draftProblem && <p className={`text-sm italic ${INK.rubric}`}>{draftProblem}</p>}
              <p className="flex flex-wrap items-baseline gap-x-4">
                <InkButton active onClick={done} disabled={saving}>
                  {saving ? "saving…" : "done"}
                </InkButton>
                <InkButton onClick={stopEditing}>cancel</InkButton>
                <button type="button" onClick={remove} className={`${dangerBtn} ml-auto`}>
                  delete loadout
                </button>
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
