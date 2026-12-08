import React, { useEffect, useRef, useState } from "react";
import { INK } from "../../styles/parchment";
import { addBtn } from "../../styles/parchmentForm";
import { DICE, addDie, appendPart, chooseDie, lastDie, modifierOf, signed, simplify, withCount, withModifier } from "./diceWords";

/* ═══════════════════════════════════════════════════════════════════
   DiceBuilder — the dice tray and its number fields, for any dice line
   (the tower's roll line, a loadout's damage or roll). It writes the
   line it's given (`value` → `onChange`); the line stays typeable too.

     tray            click a die to pick it, again for one more;
                     shift-click adds it beside the dice already there
     how many dice   the last die written ("3" in "2d4+3d6+1")
     modifier        the flat number at the end
     + more dice     keeps what's made and starts the form over for the
                     next part ("2d4+3", then "3d6+1"); the line is added
                     up as it goes ("2d4+3d6+4", diceWords.simplify)

   The number fields count as they change (LiveNumber), so the line
   shows "3d12+5" while you scroll. Mouse wheel: click in first
   (utils/numberWheel.js). Enter: `onEnter` (the tower rolls).
   `small`: a tighter tray, for under a loadout's field.
   ═══════════════════════════════════════════════════════════════════ */

const liveCls =
  "border-0 border-b border-dotted border-rule/70 bg-transparent px-0 text-center tabular-nums text-ink font-body " +
  "focus:border-solid focus:border-ink focus:outline-none focus:ring-0 " +
  "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

/* A number field that sends every change at once (InkNumber waits until
   you leave the field). */
export const LiveNumber = React.forwardRef(function LiveNumber({ value, onChange, min, max, onEnter, className = "", ...rest }, ref) {
  const [draft, setDraft] = useState(null); // what's typed, while it's typed ("", "-" on the way to "-2")
  return (
    <input
      ref={ref}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        const n = Math.trunc(Number(text));
        if (text.trim() !== "" && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
      className={`${liveCls} ${className}`}
      {...rest}
    />
  );
});

export default function DiceBuilder({ value, onChange, onEnter, small = false }) {
  const line = String(value || "");
  // The die last picked: what the number fields add when the line has no dice yet.
  const [picked, setPicked] = useState(20);
  // After "+ more dice": the form is empty again (1 · d? · 0) and the next
  // die, count or modifier starts a new part after what's written.
  const [fresh, setFresh] = useState(false);
  const countField = useRef(null);

  // A line changed from outside (typed, cleared) leaves the "fresh" form.
  const written = useRef(line);
  useEffect(() => {
    if (line !== written.current) setFresh(false);
    written.current = line;
  }, [line]);
  const write = (next) => {
    written.current = next;
    onChange(next);
  };

  const die = fresh ? null : lastDie(line);
  const sides = die?.sides ?? picked;

  const pickDie = (n, add) => {
    setPicked(n);
    write(fresh ? appendPart(line, `1d${n}`) : add ? addDie(line, n) : chooseDie(line, n));
    setFresh(false);
    countField.current?.focus(); // ready for the mouse wheel
  };
  const setCount = (n) => {
    write(fresh ? appendPart(line, `${n}d${sides}`) : withCount(line, n, sides));
    setFresh(false);
  };
  const setModifier = (n) => {
    if (fresh && !n) return;
    write(fresh ? appendPart(line, `1d${sides}${signed(n)}`) : withModifier(line, n, sides));
    setFresh(false);
  };
  const moreDice = () => {
    write(simplify(line)); // the part just made joins the rest, added up
    setFresh(true);
  };

  const dieBtn = small ? "h-7 min-w-[2.25rem] px-1.5 text-sm" : "h-9 min-w-[2.75rem] px-2 text-[15px]";
  const numCls = small ? "h-7 w-12 text-[15px]" : "h-8 w-14 text-lg";

  return (
    <div>
      <div className={`flex flex-wrap ${small ? "mb-1.5 gap-1" : "mb-2 gap-1.5"}`}>
        {DICE.map((n) => (
          <button
            key={n}
            type="button"
            onClick={(e) => pickDie(n, e.shiftKey)}
            className={`${dieBtn} rounded-[3px] border transition hover:border-rubric hover:text-rubric ${die?.sides === n ? "border-rubric text-rubric" : "border-rule/50"}`}
            title={`Roll a d${n} (click again for one more). Shift-click adds it beside the dice already there.`}
          >
            d{n}
          </button>
        ))}
      </div>

      {/* How many dice and the modifier: click in, then the mouse wheel */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-2">
        <LiveNumber
          ref={countField}
          value={die?.count ?? 1}
          min={1}
          max={1000}
          onChange={setCount}
          onEnter={onEnter}
          aria-label="How many dice"
          title="How many dice (click in, then the mouse wheel)"
          className={numCls}
        />
        <span className={`${small ? "text-[15px]" : "text-lg"} ${die ? INK.rubric : INK.faint}`}>d{sides}</span>
        <span className={`ml-3 text-sm italic ${INK.faded}`}>modifier</span>
        <LiveNumber
          value={fresh ? 0 : modifierOf(line)}
          min={-999}
          max={999}
          onChange={setModifier}
          onEnter={onEnter}
          aria-label="Modifier"
          title="Added to the roll (click in, then the mouse wheel; below 0 takes away)"
          className={numCls}
        />
        <button
          type="button"
          onClick={moreDice}
          disabled={fresh || !lastDie(line)}
          className={`${addBtn} ml-auto !text-sm`}
          title="Keep these dice and start the form over for more (2d4+3, then 3d6+1)"
        >
          + more dice
        </button>
      </div>
    </div>
  );
}
