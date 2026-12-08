import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { INK, InkChoice, InkHeading, ParchmentSheet, Title } from "../styles/parchment";
import { ghostBtn } from "../styles/parchmentForm";
import { textareaCls } from "./Catalogues/catalogueStyle";
import { API_BASE } from "../utils/api";
import { APP_NAME } from "../utils/appInfo";
import { Ext, Fine, inLinkCls } from "./aboutParts";

/* ═══════════════════════════════════════════════════════════════════
   About — one parchment sheet with three parts, reached from the header:

     How to use      the contents' link to the guide (its own page: Guide.jsx)
     Send a report   a bug, a wish or anything else, to the developer
                     (backend: routers/about.py, through a Google Form)
     Legal           the SRD credits, what the app is and isn't,
                     privacy, the AI, and the software it's built on

   The donation page is its own page (Support.jsx), always in the header.

   Wording rule for everything here and in the store listing: the rules
   are "fifth edition" / "5E". The game's own name and logo are
   Wizards of the Coast's trademarks, which the SRD licence doesn't cover.
   ═══════════════════════════════════════════════════════════════════ */

// The contents line: a part of this page (id), or another page (to).
const PARTS = [
  { to: "/Guide", label: "How to use" },
  { id: "about-report", label: "Send a report" },
  { id: "about-legal", label: "Legal" },
];

const contentsCls = "text-ink underline decoration-dotted underline-offset-4 hover:text-rubric";

const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

/* ─── the page ─── */

export default function About() {
  // { name, version, reports } from the backend (routers/about.py).
  const [info, setInfo] = useState(null);
  useEffect(() => {
    fetch(`${API_BASE}/about`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setInfo)
      .catch(() => setInfo(null));
  }, []);

  return (
    <div className="mx-auto max-w-4xl py-8">
      <ParchmentSheet>
        <Title
          after={<span className={`text-sm italic ${INK.faded}`}>a toolkit for fifth edition players and game masters</span>}
        >
          <span className="inline-flex items-center gap-3">
            <img src="/icon.png" alt="" className="h-10 w-10 rounded-md" />
            About {APP_NAME}
          </span>
        </Title>

        <p className="mb-5 text-[16px] leading-relaxed text-ink">
          {APP_NAME} keeps your characters, campaigns, notes and rules in one place, on your own computer. Build characters, play them from their sheets,
          prepare encounters and run combat, look anything up in the catalogues, and ask the assistant about your own campaign notes.
        </p>

        {/* Contents */}
        <nav className="mb-10 flex flex-wrap items-baseline gap-x-2 text-sm" aria-label="On this page">
          <span className={`italic ${INK.faded}`}>On this page:</span>
          {PARTS.map((p, i) => (
            <React.Fragment key={p.label}>
              {i > 0 && <span className={INK.faint}>·</span>}
              {p.to ? (
                <Link to={p.to} className={contentsCls}>
                  {p.label}
                </Link>
              ) : (
                <button type="button" onClick={() => goTo(p.id)} className={contentsCls}>
                  {p.label}
                </button>
              )}
            </React.Fragment>
          ))}
        </nav>

        {/* ─── Send a report ─── */}
        <section id="about-report" className="mb-12 scroll-mt-4">
          <InkHeading>Send a report</InkHeading>
          <SendReport ready={info?.reports} />
        </section>

        {/* ─── Legal ─── */}
        <section id="about-legal" className="scroll-mt-4">
          <InkHeading>Legal</InkHeading>

          <div className="space-y-6">
            <div className="space-y-2">
              <h5 className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${INK.faded}`}>The rules</h5>
              <Fine>
                {APP_NAME} is an independent tool, compatible with fifth edition. It is not made, endorsed or approved by Wizards of the Coast.
              </Fine>
              <Fine>
                This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at{" "}
                <Ext href="https://dnd.wizards.com/resources/systems-reference-document" />. The SRD 5.1 is licensed under the Creative Commons Attribution
                4.0 International License available at <Ext href="https://creativecommons.org/licenses/by/4.0/legalcode" />.
              </Fine>
              <Fine>
                This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at{" "}
                <Ext href="https://www.dndbeyond.com/srd" />. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License,
                available at <Ext href="https://creativecommons.org/licenses/by/4.0/legalcode" />.
              </Fine>
            </div>

            <div className="space-y-2">
              <h5 className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${INK.faded}`}>What you make</h5>
              <Fine>
                Your characters, campaigns, notes, homebrew and pictures are yours. They're kept on this computer only; {APP_NAME} has no accounts and no
                servers, and collects nothing about you or how you use it. Only a report you send yourself (above) leaves this computer, and only what it
                says it sends. Entries you add to the catalogue yourself are your own responsibility.
              </Fine>
            </div>

            <div className="space-y-2">
              <h5 className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${INK.faded}`}>The assistant</h5>
              <Fine>
                The assistant is powered by OpenAI and uses your own API key. What you send it, and the notes found for it, go to OpenAI and fall under{" "}
                <Ext href="https://openai.com/policies/">OpenAI's terms and policies</Ext>. Its answers and pictures can be wrong or odd: check anything that
                matters.
              </Fine>
            </div>

            <div className="space-y-2">
              <h5 className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${INK.faded}`}>Built with</h5>
              <Fine>
                {APP_NAME} is built on open-source software, among it Electron, React, Tailwind CSS, Tiptap, FastAPI, Pydantic and LanceDB. Each is used
                under its own licence; the licence texts come with the app.
              </Fine>
            </div>

            <div className="space-y-2">
              <h5 className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${INK.faded}`}>No warranty</h5>
              <Fine>
                {APP_NAME} is provided as it is, without any warranty. Keep a backup of your data folder (see{" "}
                <Link to="/Guide#guide-data" className={inLinkCls}>
                  Your data
                </Link>
                ).
              </Fine>
            </div>
          </div>
        </section>

        <p className={`mt-10 text-center text-xs italic ${INK.faded}`}>
          {info?.version && <>Version {info.version} · </>}
          Enjoying it?{" "}
          <Link to="/Support" className="underline decoration-dotted underline-offset-2 hover:text-rubric">
            Support {APP_NAME}
          </Link>
          .
        </p>
      </ParchmentSheet>
    </div>
  );
}

/* ─── Send a report ─── */

const KIND_OPTIONS = [
  { value: "bug", label: "Bug" },
  { value: "wish", label: "Wish" },
  { value: "other", label: "Other" },
];
const KIND_HINTS = {
  bug: "Something broke or acts wrong. Say what you did, what you expected, and what happened instead.",
  wish: "Something you'd like it to do, or do differently.",
  other: "Anything else you want to say.",
};
const MAX_MESSAGE = 5000; // the same as MAX_MESSAGE in routers/about.py

const fieldCls =
  "h-8 w-72 border-0 border-b border-dotted border-rule/70 bg-transparent px-0 text-[15px] text-ink placeholder:text-ink-faint focus:border-solid focus:border-ink focus:outline-none focus:ring-0";

// The server's reason as one sentence (a 422 lists what's wrong with each field).
function reasonOf(body, status) {
  const d = body?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d[0]?.msg) return String(d[0].msg).replace(/^Value error, /, "");
  return `Something went wrong (the app's server said ${status}).`;
}

/* Bug · Wish · Other, the message, and an email if they'd like an answer.
   Sent through the backend, which hands it to the developer's Google Form.
   The text stays until it's sent, so nothing is lost when it fails. */
function SendReport({ ready }) {
  const [kind, setKind] = useState("bug");
  const [message, setMessage] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { bad?, text }

  const send = async (e) => {
    e.preventDefault();
    if (!message.trim() || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch(`${API_BASE}/about/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, message, reply_to: replyTo.trim() || null }),
      });
      if (res.ok) {
        setMessage("");
        setNote({ text: replyTo.trim() ? "Sent. Thank you! I'll answer by email." : "Sent. Thank you!" });
      } else {
        setNote({ bad: true, text: reasonOf(await res.json().catch(() => null), res.status) });
      }
    } catch {
      setNote({ bad: true, text: "Couldn't reach the app's server." });
    }
    setBusy(false);
  };

  return (
    <form onSubmit={send} className="text-[15px] leading-relaxed text-ink">
      <p className="mb-4">Found a bug, wish {APP_NAME} did something, or want to say something else? Send it from here and it goes straight to me.</p>

      <div className="mb-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span>It's a</span>
        <InkChoice options={KIND_OPTIONS} value={kind} onChange={setKind} label="What kind of report" />
      </div>
      <p className={`mb-3 text-xs italic ${INK.faded}`}>{KIND_HINTS[kind]}</p>

      <label htmlFor="report-message" className="sr-only">
        Your message
      </label>
      <textarea
        id="report-message"
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          setNote(null);
        }}
        rows={7}
        maxLength={MAX_MESSAGE}
        placeholder="Write it here…"
        disabled={!ready}
        className={`${textareaCls} resize-y`}
      />
      <div className={`mt-0.5 text-right text-xs ${INK.faded}`}>
        {message.length} / {MAX_MESSAGE}
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <label htmlFor="report-email">Your email</label>
        <input
          id="report-email"
          type="email"
          value={replyTo}
          onChange={(e) => {
            setReplyTo(e.target.value);
            setNote(null);
          }}
          maxLength={200}
          placeholder="only if you'd like an answer"
          autoComplete="email"
          disabled={!ready}
          className={fieldCls}
        />
        <button type="submit" disabled={!ready || busy || !message.trim()} className={`ml-auto ${ghostBtn} !text-rubric`}>
          {busy ? "sending…" : "send"}
        </button>
      </div>

      {note && <p className={`mt-2 text-sm italic ${note.bad ? "text-bad" : "text-good"}`}>{note.text}</p>}
      {ready === false && <p className={`mt-2 text-xs italic ${INK.faded}`}>Reports aren't switched on in this version yet.</p>}
      <p className={`mt-3 text-xs italic ${INK.faded}`}>
        What's sent: the kind, your message, your email if you give one, and the app's version. Nothing else. It travels through Google Forms.
      </p>
    </form>
  );
}
