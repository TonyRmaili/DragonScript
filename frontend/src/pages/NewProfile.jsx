import React, { useState } from "react";
import useProfileStore from "../store/ProfileStore";
import { ParchmentSheet } from "../styles/parchment";

/* The first thing a new app shows: make a profile. A name is all it
   takes (no password, no email). Layout shows this instead of the pages
   while there is no profile; more profiles are made in Settings. */

const fieldCls =
  "h-9 w-full rounded-none border-0 border-b border-dotted border-rule/70 bg-transparent px-0 font-body text-[17px] text-ink placeholder:text-ink-faint focus:border-solid focus:border-ink focus:outline-none focus:ring-0";

const sealBtn =
  "mt-2 w-full rounded-md border border-rubric/60 py-2 text-[17px] font-semibold tracking-wide text-rubric transition hover:bg-rubric hover:text-page-light disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-rubric";

export default function NewProfile() {
  const createProfile = useProfileStore((s) => s.createProfile);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const r = await createProfile(name.trim());
    setBusy(false);
    if (!r.ok) setProblem(r.message);
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center py-10">
      <div className="w-full max-w-md">
        <ParchmentSheet>
          <h2 className="mb-2 text-center text-3xl tracking-wide text-ink">Welcome</h2>
          <p className="mb-6 text-center text-sm italic text-ink-faded">
            Make a profile to keep your characters, campaigns and notes in. Anyone else using this computer can make their own later, in Settings.
          </p>
          <form onSubmit={submit}>
            <label htmlFor="profile-name" className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-faded">
              Your name
            </label>
            <input
              id="profile-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setProblem(null);
              }}
              maxLength={40}
              autoFocus
              autoComplete="off"
              className={`${fieldCls} mb-5`}
            />
            {problem && <p className="mb-3 text-center text-sm italic text-bad">{problem}</p>}
            <button type="submit" disabled={busy || !name.trim()} className={sealBtn}>
              {busy ? "Making it…" : "Make my profile"}
            </button>
          </form>
        </ParchmentSheet>
      </div>
    </div>
  );
}
