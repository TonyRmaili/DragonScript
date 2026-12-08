import React, { useState } from "react";
import MinionDicePanel from "../../pages/Characters/sheet/minions/MinionDicePanel";
import useDiceStore from "../../store/DiceStore";
import useMinionStore from "../../store/MinionStore";
import { usePopupStore } from "../../store/PopupStore";
import { INK, InkButton, InkNumber, InkText, ParchmentSheet } from "../../styles/parchment";
import { chipBtn } from "../../styles/parchmentForm";
import RollLog from "./RollLog";
import DiceBuilder from "./DiceBuilder";
import Loadouts from "./Loadouts";
import { MODES, simplify } from "./diceWords";

/* ═══════════════════════════════════════════════════════════════════
   DiceTowerWindow — the dice tower as a card window (popup type "dice";
   there is only one). The footer's DiceTower button opens it and puts it
   away again; so do × and a right-click anywhere on it. Put away, it keeps
   its place and size and stays out of the deck.

   Left:  the dice form (DiceBuilder: the tray, how many dice, a modifier,
          "+ more dice") and the line it writes, where any roll can be typed
          too ("100d6", "4d6kh3", "1d20+1d6+5"), added up when it's rolled
          ("1d6+2+1d6" → "2d6+2"); how many times, advantage, an
          optional "vs" (count how many reach an AC or DC), and your
          loadouts (Loadouts.jsx): attacks, saves and sets of rolls you keep
          using; the tracker's and minions' attack / save forms fill in
          from them.
          The Minions tab (when the sheet's character has minions) rolls
          their attacks and saves, and incoming damage on them
          (pages/Characters/sheet/minions/MinionDicePanel).
   Right: every roll made anywhere in WebChar while the app is open,
          newest first (the tracker's saves and attacks land here too).

   All dice are rolled by the backend (DiceStore → routers/dice.py).
   ═══════════════════════════════════════════════════════════════════ */

export const DICE_WINDOW = "dice-tower";

export const diceWindowId = () => DICE_WINDOW;

// `tab`: open it on "roll" or "minions" (the sheet's minions open it on theirs).
export function openDiceTower(tab) {
  if (typeof tab === "string") useDiceStore.getState().setTab(tab);
  const store = usePopupStore.getState();
  const known = store.openPopups.some((p) => p.id === DICE_WINDOW) || store.minimized.some((p) => p.id === DICE_WINDOW);
  store.open("dice", { name: "Dice tower" });
  if (!known) {
    const width = Math.min(1040, window.innerWidth - 32);
    const height = Math.max(480, window.innerHeight - 120);
    usePopupStore.getState().resize(DICE_WINDOW, width, height);
    usePopupStore.getState().move(DICE_WINDOW, Math.max(16, window.innerWidth - width - 24), 56);
  }
}

// The footer's DiceTower button: open it, bring it to the front, or — when
// it's already in front — put it away (minimized; it isn't in the deck).
export function toggleDiceTower() {
  const store = usePopupStore.getState();
  const open = store.openPopups.find((p) => p.id === DICE_WINDOW);
  if (!open) return openDiceTower();
  const onTop = store.openPopups.every((p) => p.id === DICE_WINDOW || (p.zIndex ?? 0) < (open.zIndex ?? 0));
  if (onTop) store.minimize(DICE_WINDOW);
  else store.focus(DICE_WINDOW);
}

/* ─── the card ───────────────────────────────────────────────────── */

export default function DiceTowerWindow() {
  const log = useDiceStore((s) => s.log);
  const tab = useDiceStore((s) => s.tab);
  const setTab = useDiceStore((s) => s.setTab);
  const hasMinions = useMinionStore((s) => s.minions.length > 0);
  const [expression, setExpression] = useState("");
  const [times, setTimes] = useState(1);
  const [mode, setMode] = useState("normal");
  const [against, setAgainst] = useState(null);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  // lines: [{ label, expression, times, mode }]
  const roll = async (lines, label = "") => {
    setBusy(true);
    const res = await useDiceStore.getState().roll(
      lines.map((l) => ({ label: l.label || "", expression: l.expression, times: Math.max(1, l.times || 1), mode: l.mode || "normal", against: l.against ?? null })),
      { source: label ? `Dice tower · ${label}` : "Dice tower" }
    );
    setBusy(false);
    setProblem(res.ok ? null : res.message);
  };

  // Rolled as it's shown: added up first ("1d6+2+1d6" → "2d6+2"), the line too.
  const rollTyped = () => {
    const line = simplify(expression);
    if (!line) return;
    setExpression(line);
    roll([{ expression: line, times, mode, against }]);
  };

  return (
    <div className="@container h-full overflow-y-auto bg-desk-deep">
      <div className="flex flex-col gap-2 p-2 @3xl:h-full @3xl:flex-row">
        {/* ── rolling ── */}
        <div className="shrink-0 @3xl:w-[48%] @3xl:overflow-y-auto">
          <ParchmentSheet>
            <div className="mb-3 flex flex-wrap items-baseline gap-x-5">
              <h2 className="text-2xl tracking-wide">Dice tower</h2>
              {(hasMinions || tab === "minions") && (
                <span className="flex items-baseline gap-x-4">
                  {[
                    { value: "roll", label: "Roll" },
                    { value: "minions", label: "Minions" },
                  ].map((t) => (
                    <button key={t.value} type="button" onClick={() => setTab(t.value)} className={`text-lg ${tab === t.value ? `${INK.rubric} underline decoration-dotted underline-offset-4` : `${INK.faded} hover:text-ink`}`}>
                      {t.label}
                    </button>
                  ))}
                </span>
              )}
            </div>

            {tab === "minions" ? (
              <MinionDicePanel />
            ) : (
            <>

            <div className="mb-2">
              <DiceBuilder value={expression} onChange={setExpression} onEnter={() => rollTyped()} />
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
              <InkText
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && rollTyped()}
                onBlur={() => setExpression((x) => simplify(x))}
                placeholder="1d20+5, 8d6, 100d6, 4d6kh3…"
                aria-label="What to roll"
                className="h-9 min-w-[12rem] flex-1 text-lg"
              />
              <span className={`flex items-baseline gap-1.5 text-sm italic ${INK.faded}`}>
                ×
                <InkNumber value={times} min={1} max={1000} fallback={1} onChange={(v) => setTimes(v ?? 1)} aria-label="How many times" className="h-8 w-14 text-center" />
              </span>
              <span className={`flex items-baseline gap-1.5 text-sm italic ${INK.faded}`} title="Count how many reach an AC or DC (a natural 20 always does, a 1 never)">
                vs
                <InkNumber value={against} onChange={setAgainst} placeholder="—" aria-label="Against (AC or DC)" className="h-8 w-12 text-center" />
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {MODES.map((m) => (
                <button key={m.value} type="button" onClick={() => setMode(m.value)} className={chipBtn(mode === m.value)} title={m.value === "normal" ? "No advantage" : `The first d20 is rolled with ${m.value}`}>
                  {m.label}
                </button>
              ))}
              <span className="ml-auto flex items-baseline gap-x-4">
                {expression && (
                  <InkButton onClick={() => setExpression("")} title="Empty the line">
                    clear
                  </InkButton>
                )}
                <InkButton active onClick={rollTyped} disabled={!expression.trim() || busy}>
                  {busy ? "rolling…" : "roll"}
                </InkButton>
              </span>
            </div>
            {problem && <p className={`mt-2 text-sm italic ${INK.rubric}`}>{problem}</p>}

            <div className="mt-6">
              <Loadouts onRoll={roll} />
            </div>
            </>
            )}
          </ParchmentSheet>
        </div>

        {/* ── what was rolled ── */}
        <div className="min-h-[18rem] min-w-0 flex-1 @3xl:overflow-y-auto">
          <ParchmentSheet>
            <div className="mb-1 flex items-baseline gap-3">
              <h3 className="text-xl tracking-wide">Rolls</h3>
              {log.length > 0 && <span className={`text-xs italic ${INK.faint}`}>{log.length} · kept while the app is open</span>}
              {log.length > 0 && (
                <span className="ml-auto">
                  <InkButton onClick={() => useDiceStore.getState().clearLog()}>clear</InkButton>
                </span>
              )}
            </div>
            <RollLog log={log} onAgain={(entry) => roll(entry.request.rolls, entry.source.replace(/^Dice tower( · )?/, ""))} />
          </ParchmentSheet>
        </div>
      </div>
    </div>
  );
}