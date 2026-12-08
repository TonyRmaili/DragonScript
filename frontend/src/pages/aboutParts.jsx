import React, { createContext, useContext } from "react";

/* The small pieces of text the About page and the guide (Guide.jsx) are
   written with, so every page about the app reads the same. */

/* Which topics are open, for a page whose topics fold away (the guide):
   { isOpen(id), toggle(id) }. Without it every topic is simply open. */
export const TopicsContext = createContext(null);

/* One topic of the guide: a title and its text. `id` lets a link jump to
   it. Inside a TopicsContext the title is a button that folds it open and
   shut, with the same diamond as the Builder Wizard's on Create. */
export function Topic({ id, title, children }) {
  const topics = useContext(TopicsContext);
  const open = topics ? topics.isOpen(id) : true;

  return (
    <div id={id} className="mb-5 scroll-mt-4">
      {topics ? (
        <button type="button" onClick={() => topics.toggle(id)} aria-expanded={open} className="group flex items-center gap-3 text-left">
          <span
            aria-hidden="true"
            className={`block h-2.5 w-2.5 shrink-0 rotate-45 border-[1.5px] transition ${
              open ? "border-rubric bg-rubric" : "border-rule/70 group-hover:border-ink"
            }`}
          />
          <h5
            className={`text-[18px] tracking-wide group-hover:underline group-hover:decoration-dotted group-hover:underline-offset-4 ${
              open ? "text-rubric" : "text-ink"
            }`}
          >
            {title}
          </h5>
        </button>
      ) : (
        <h5 className="mb-1.5 text-[18px] tracking-wide text-ink">{title}</h5>
      )}
      {open && <div className={`space-y-2 text-[15px] leading-relaxed text-ink ${topics ? "mb-7 mt-2 pl-[22px]" : ""}`}>{children}</div>}
    </div>
  );
}

// A heading inside a topic, for a topic with several parts.
export const Sub = ({ children }) => <h6 className="!mt-5 text-[15px] font-semibold tracking-wide text-ink">{children}</h6>;

// A tip: a short aside in the faded ink, after its "Tip:".
export const Tip = ({ children }) => (
  <p className="italic text-ink-faded">
    <span className="font-semibold not-italic text-ink">Tip: </span>
    {children}
  </p>
);

// A bulleted list in ink.
export const List = ({ children }) => <ul className="ml-5 list-disc space-y-1 marker:text-ink-faint">{children}</ul>;

// The name of something on screen (a button, a tab, a page).
export const Ui = ({ children }) => <span className="font-semibold">{children}</span>;

// A link to a website, opened in the normal browser.
export const Ext = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className="break-words underline decoration-dotted underline-offset-2 hover:text-rubric">
    {children ?? href}
  </a>
);

// A legal paragraph: the same ink, a little smaller.
export const Fine = ({ children }) => <p className="text-[14px] leading-relaxed text-ink">{children}</p>;

// A link inside the app, in the same dotted style.
export const inLinkCls = "underline decoration-dotted underline-offset-2 hover:text-rubric";
