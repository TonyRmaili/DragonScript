import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { INK, ParchmentSheet, Title } from "../styles/parchment";
import { APP_NAME, DATA_FOLDER } from "../utils/appInfo";
import { Ext, List, Sub, Tip, Topic, TopicsContext, Ui, inLinkCls } from "./aboutParts";

/* ═══════════════════════════════════════════════════════════════════
   How to use — a walk through the app, one topic per area. Reached from
   the About page. Every topic starts folded shut: its title opens it, and
   so does its name in "On this page". A link can open and jump to a
   topic: /Guide#guide-data.

   The same wording rule as the About page: the rules are "fifth
   edition" / "5E", never the game's trademarked name.
   ═══════════════════════════════════════════════════════════════════ */

const TOPICS = [
  { id: "guide-profiles", label: "Profiles" },
  { id: "guide-characters", label: "Characters" },
  { id: "guide-catalogues", label: "Catalogues" },
  { id: "guide-cards", label: "Card windows" },
  { id: "guide-footer", label: "The footer" },
  { id: "guide-campaigns", label: "Campaigns" },
  { id: "guide-assistant", label: "The assistant" },
  { id: "guide-settings", label: "Settings" },
  { id: "guide-data", label: "Your data" },
];

const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function Guide() {
  // The topics folded open (ids). All shut to begin with.
  const [open, setOpen] = useState(() => new Set());
  const topics = useMemo(
    () => ({
      isOpen: (id) => open.has(id),
      toggle: (id) =>
        setOpen((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        }),
    }),
    [open]
  );

  // Open a topic and go to it (after it has opened, so the page has its height).
  const goTo = (id) => {
    setOpen((prev) => new Set(prev).add(id));
    requestAnimationFrame(() => scrollTo(id));
  };

  // Arriving with #guide-… (a link from another page): open that topic.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) goTo(hash.slice(1));
  }, [hash]);

  const allOpen = open.size === TOPICS.length;

  return (
    <div className="mx-auto max-w-4xl py-8">
      <ParchmentSheet>
        <Link to="/About" className={`mb-2 inline-block text-sm italic ${INK.faded} ${inLinkCls}`}>
          ← About {APP_NAME}
        </Link>
        <Title>How to use {APP_NAME}</Title>

        {/* Contents: a name opens its topic and goes to it */}
        <nav className="mb-3 flex flex-wrap items-baseline gap-x-2 text-sm" aria-label="On this page">
          <span className={`italic ${INK.faded}`}>On this page:</span>
          {TOPICS.map((t, i) => (
            <React.Fragment key={t.id}>
              {i > 0 && <span className={INK.faint}>·</span>}
              <button type="button" onClick={() => goTo(t.id)} className="text-ink underline decoration-dotted underline-offset-4 hover:text-rubric">
                {t.label}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setOpen(allOpen ? new Set() : new Set(TOPICS.map((t) => t.id)))}
          className={`mb-8 text-sm italic ${INK.faded} ${inLinkCls}`}
        >
          {allOpen ? "close all" : "open all"}
        </button>

        <TopicsContext.Provider value={topics}>

        <Topic id="guide-profiles" title="Profiles">
          <p>
            Everything you make belongs to a profile. Anyone sharing this computer can have their own, with their own characters, campaigns and notes.
            Make, switch, rename or delete profiles in <Ui>Settings → Profiles</Ui>; the one in use shows under <Ui>Settings</Ui> in the header.
          </p>
        </Topic>

        <Topic id="guide-characters" title="Characters">
          <p>
            There are two ways to work on a character. <Ui>Create</Ui> builds one by the book: it only offers what the rules allow. <Ui>Sheets</Ui>{" "}
            is free: change anything, rules or not.
          </p>

          <Sub>Create: by the book</Sub>
          <p>
            Your roster is at the top: click a character to put it in <Ui>Sheets</Ui> (click again to take it out), right-click it for more.
          </p>
          <p>
            Below it, the <Ui>Builder Wizard</Ui> walks you through a new character: ability scores, race, background and class. At each step it offers
            only what the rules allow: the choices your race, background and each class level give you, with their prerequisites checked. Under{" "}
            <Ui>Ruleset</Ui>, pick <Ui>Modern</Ui>, <Ui>Classic</Ui> or both to choose which rules you build from. Choices you leave open can be finished
            on the sheet later: create the character anyway.
          </p>
          <p>
            <Ui>Save as</Ui> decides where it goes: <Ui>my character</Ui> (your roster), and/or an <Ui>NPC</Ui> or <Ui>party member</Ui> in one of your
            campaigns.
          </p>

          <Sub>Autofill</Sub>
          <p>
            Tick <Ui>Autofill the rest</Ui> and everything you leave open is filled in for you, picked at random from what the rules offer. Whatever you
            picked yourself is kept. Set <Ui>up to level</Ui> for how high the character goes. The preview shows the result before you create it; if
            you don't like it, <Ui>reroll</Ui>.
          </p>
          <Tip>
            In a hurry for an NPC or a stand-in? Set only what matters (the level, a class or two, the race) and let autofill do the rest. You get a
            whole character in seconds instead of making every choice yourself.
          </Tip>

         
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
          <p>
            Unlike Create, Define doesn't hold you to the rules. Take any feat from the catalogue whenever you like, swap race or background (a
            missing prerequisite is only a warning), change spell slots and how many spells are prepared, and add your own skills and attacks.
            Handy for homebrew, house rules, and characters from a game already under way.
          </p>

          <Sub>Characters in a campaign</Sub>
          <p>
            Right-click a character in your roster and choose <Ui>Add to the party of…</Ui> or <Ui>Add as an NPC to…</Ui> a campaign (or pick a
            campaign under <Ui>Save as</Ui> when you create one). They then show up in that campaign's <Ui>Combat</Ui> as a statblock.
          </p>
          <p>
            What the campaign gets is a <Ui>snapshot</Ui>: a copy of the character as it is at that moment. Changes you make to the character later
            don't reach the copy, and changes to the copy don't touch your character. To bring the campaign up to date, add the character again:
            you're asked before the old copy is replaced with a fresh one.
          </p>
        </Topic>

        <Topic id="guide-catalogues" title="Catalogues">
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

        <Topic id="guide-cards" title="Card windows">
          <p>
            Entries, statblocks and other details open as card windows on top of the page. Drag them by their top, resize them from the edges, and
            minimize them when you need the room: minimized cards wait in the <Ui>CardDeck</Ui> at the bottom.
          </p>
        </Topic>

        <Topic id="guide-footer" title="The footer">
          <p>Move the mouse to the bottom edge of the window and the footer slides up:</p>
          <List>
            <li>
              <Ui>Omni-Search</Ui> searches every catalogue at once.
            </li>
            <li>
              <Ui>DiceTower</Ui> rolls dice and keeps a log of the rolls. Its loadouts keep what you roll again and again: an attack (rolled against an AC, with damage only on hits), a save, or a set of rolls. The tracker and the minions fill their attack and save forms from them.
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

        <Topic id="guide-campaigns" title="Campaigns">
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

        <Topic id="guide-assistant" title="The assistant">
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

        <Topic id="guide-settings" title="Settings">
          <p>
            Pick a theme and change its colours, save your OpenAI key and daily limit, change what the assistant is told when no campaign is picked,
            and manage profiles.
          </p>
        </Topic>

        <Topic id="guide-data" title="Your data">
          <p>
            Everything lives on this computer, in <code className="text-[13px]">{DATA_FOLDER}</code> (paste that into the address bar of File
            Explorer). To back up, copy that folder somewhere safe.
          </p>
          <p>
            If you got {APP_NAME} from the Microsoft Store, Windows keeps that folder in the Store's own place instead: open{" "}
            <code className="text-[13px]">%LOCALAPPDATA%\Packages</code>, then the folder whose name starts with{" "}
            <code className="text-[13px]">DragonScripter.DragonScript</code>, then <code className="text-[13px]">LocalCache\Roaming\DragonScript\data</code>.
          </p>
          <p>
            Updating {APP_NAME} keeps your data. Uninstalling depends on where you got it: the installer from GitHub leaves your data in place, but
            uninstalling the Microsoft Store version deletes it, so make a backup first.
          </p>
          <p>
            Nothing is sent anywhere unless you send it: your questions to the assistant go to OpenAI, with your own key, and a report you send
            from the <Link to="/About" className={inLinkCls}>About</Link> page goes to a Google Form. Your OpenAI key is kept in Windows' password vault, never in a file.
          </p>
        </Topic>
        </TopicsContext.Provider>
      </ParchmentSheet>
    </div>
  );
}
