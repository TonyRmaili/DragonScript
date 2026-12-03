import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { INK, InkChoice, InkHeading, ParchmentSheet, Title } from "../styles/parchment";
import { ghostBtn } from "../styles/parchmentForm";
import { textareaCls } from "./Catalogues/catalogueStyle";
import { API_BASE } from "../utils/api";
import { APP_NAME, DATA_FOLDER } from "../utils/appInfo";

/* ═══════════════════════════════════════════════════════════════════
   About — one parchment sheet with three parts, reached from the header:

     How to use      a walk through the app, one topic per area
     Send a report   a bug, a wish or anything else, to the developer
                     (backend: routers/about.py, through a Google Form)
     Legal           the SRD credits, what the app is and isn't,
                     privacy, the AI, and the software it's built on

   The donation page is its own page (Support.jsx), always in the header.

   Wording rule for everything here and in the store listing: the rules
   are "fifth edition" / "5E". The game's own name and logo are
   Wizards of the Coast's trademarks, which the SRD licence doesn't cover.
   ═══════════════════════════════════════════════════════════════════ */

const PARTS = [
  { id: "about-guide", label: "How to use" },
  { id: "about-report", label: "Send a report" },
  { id: "about-legal", label: "Legal" },
];

const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

/* ─── small pieces ─── */

// One topic of the guide: a title and its text.
function Topic({ title, children }) {
  return (
    <div className="mb-7">
      <h5 className="mb-1.5 text-[18px] tracking-wide text-ink">{title}</h5>
      <div className="space-y-2 text-[15px] leading-relaxed text-ink">{children}</div>
    </div>
  );
}

// A bulleted list in ink.
const List = ({ children }) => <ul className="ml-5 list-disc space-y-1 marker:text-ink-faint">{children}</ul>;

// The name of something on screen (a button, a tab, a page).
const Ui = ({ children }) => <span className="font-semibold">{children}</span>;

// A link to a website, opened in the normal browser.
const Ext = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className="break-words underline decoration-dotted underline-offset-2 hover:text-rubric">
    {children ?? href}
  </a>
);

// A legal paragraph: the same ink, a little smaller.
const Fine = ({ children }) => <p className="text-[14px] leading-relaxed text-ink">{children}</p>;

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
            <React.Fragment key={p.id}>
              {i > 0 && <span className={INK.faint}>·</span>}
              <button type="button" onClick={() => goTo(p.id)} className="text-ink underline decoration-dotted underline-offset-4 hover:text-rubric">
                {p.label}
              </button>
            </React.Fragment>
          ))}
        </nav>

        {/* ─── How to use ─── */}
        <section id="about-guide" className="mb-12 scroll-mt-4">
          <InkHeading>How to use</InkHeading>

          <Topic title="Profiles">
            <p>
              Everything you make belongs to a profile. Anyone sharing this computer can have their own, with their own characters, campaigns and notes.
              Make, switch, rename or delete profiles in <Ui>Settings → Profiles</Ui>; the one in use shows under <Ui>Settings</Ui> in the header.
            </p>
          </Topic>

          <Topic title="Characters">
            <p>
              <Ui>Create</Ui> walks you through a new character step by step: race, class, background and the rest. Leave a step on random and it's picked
              for you, or turn random off and choose yourself. To fill in a sheet by hand, turn random off and create right away.
            </p>
            <p>
              <Ui>Sheets</Ui> opens your characters, several at once if you like: handy for a whole party. Each sheet has two sides:
            </p>
            <List>
              <li>
                <Ui>Define</Ui>, where the character is set up: class, feats and options, spellbook, resources, inventory, abilities, minions, biography,
                lore, and anything custom.
              </li>
              <li>
                <Ui>Play</Ui>, for the table: attacks, spells, resources, hit points and rests. Rest one character, or the whole party from the top bar.
              </li>
            </List>
          </Topic>

          <Topic title="Catalogues">
            <p>
              Races, classes, spells, items, feats, backgrounds, monsters and optional features, plus rules, lore and a toolkit to look things up. Filter a
              list to find what you need, and open an entry to read it as a card.
            </p>
            <p>
              Make your own entries, or copy one and change it. Give each a <Ui>Source</Ui>: <Ui>Homebrew</Ui>, a book you own, your campaign,
              whatever helps you find it again; the source filter then shows just those. Your entries are shared by every profile on this
              computer, and updates never touch them. Right-click an entry for its options: copy, and for your own, edit or delete.
            </p>
          </Topic>

          <Topic title="Card windows">
            <p>
              Entries, statblocks and other details open as card windows on top of the page. Drag them by their top, resize them from the edges, and
              minimize them when you need the room: minimized cards wait in the <Ui>CardDeck</Ui> at the bottom.
            </p>
          </Topic>

          <Topic title="The footer">
            <p>Move the mouse to the bottom edge of the window and the footer slides up:</p>
            <List>
              <li>
                <Ui>Omni-Search</Ui> searches every catalogue at once.
              </li>
              <li>
                <Ui>DiceTower</Ui> rolls dice, keeps a log of the rolls, and saves your favourite sets of dice as loadouts.
              </li>
              <li>
                <Ui>Assistant</Ui> answers questions and paints pictures (see below).
              </li>
              <li>
                <Ui>CardDeck</Ui> holds your minimized cards.
              </li>
            </List>
            <p>The dice tower and the assistant go away again with their button, their ×, or a right-click on them.</p>
          </Topic>

          <Topic title="Campaigns">
            <p>
              Make a campaign for each game you run, and keep campaigns in folders. Right-click a campaign to rename, move, copy or delete it. Inside a
              campaign:
            </p>
            <List>
              <li>
                <Ui>Files</Ui>: your notes, written in a document editor with headings, lists and tables, sorted into folders, with pictures. Search them by
                name or by what's written in them.
              </li>
              <li>
                <Ui>Prompts</Ui>: instructions for the assistant about this campaign. Tick the ones it should follow.
              </li>
              <li>
                <Ui>Combat</Ui>: your party, NPCs and monsters as statblocks, templates that add the same changes to many of them, groups, and encounters to
                prepare ahead. Run a fight in the initiative tracker.
              </li>
              <li>
                <Ui>Tables</Ui>: your own roll tables.
              </li>
            </List>
          </Topic>

          <Topic title="The assistant">
            <p>
              The assistant needs an OpenAI API key of your own: make one at <Ext href="https://platform.openai.com/api-keys">platform.openai.com/api-keys</Ext>{" "}
              and paste it in <Ui>Settings → AI &amp; API Keys</Ui>. Until then the assistant stays locked.
            </p>
            <List>
              <li>
                <Ui>With a campaign picked</Ui>, it reads the notes that fit your question and follows the campaign's ticked prompts.
              </li>
              <li>
                <Ui>Without one</Ui>, it's a general fifth edition helper.
              </li>
              <li>Copy an answer, edit it, or save it into your campaign as a note. It can paint pictures too.</li>
            </List>
            <p>
              OpenAI charges your key for what you use. Set a <Ui>daily token limit</Ui> in Settings to stay in control; the assistant pauses until
              midnight once the day's tokens are used.
            </p>
          </Topic>

          <Topic title="Settings">
            <p>
              Pick a theme and change its colours, save your OpenAI key and daily limit, change what the assistant is told when no campaign is picked,
              and manage profiles.
            </p>
          </Topic>

          <Topic title="Your data">
            <p>
              Everything lives on this computer, in <code className="text-[13px]">{DATA_FOLDER}</code> (paste that into the address bar of File
              Explorer). To back up, copy that folder somewhere safe. Uninstalling {APP_NAME} leaves it in place.
            </p>
            <p>
              Nothing is sent anywhere, except your questions to the assistant: those go to OpenAI, with your own key. Your OpenAI key is kept in
              Windows' password vault, never in a file.
            </p>
          </Topic>
        </section>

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
                {APP_NAME} is provided as it is, without any warranty. Keep a backup of your data folder (see <Ui>Your data</Ui> above).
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
