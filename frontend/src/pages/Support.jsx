import React from "react";
import { Link } from "react-router-dom";
import { INK, InkHeading, ParchmentSheet, Title } from "../styles/parchment";
import { APP_NAME, SUPPORT_URL } from "../utils/appInfo";

/* ═══════════════════════════════════════════════════════════════════
   Support — the donation page, one click away in the header at all
   times.

   The donating happens on a well-known site (SUPPORT_URL in
   utils/appInfo.js), opened in the normal browser: no payment details
   ever pass through the app. Until that page exists, the button says
   donations open soon.
   ═══════════════════════════════════════════════════════════════════ */

const sealBtn =
  "inline-block rounded-md border border-rubric/60 px-8 py-2.5 text-[17px] font-semibold tracking-wide text-rubric transition hover:bg-rubric hover:text-page-light";

export default function Support() {
  return (
    <div className="mx-auto max-w-2xl py-8">
      <ParchmentSheet>
        <Title>Support {APP_NAME}</Title>

        <div className="space-y-3 text-[16px] leading-relaxed text-ink">
          <p>
            {APP_NAME} is free: no ads, no accounts, no subscriptions, and everything you make stays on your own computer.
          </p>
          <p>
            It's made by one developer. If it makes your games easier to run or to play, a small donation helps keep it growing: new features, fixes, and
            more of the things you ask for.
          </p>
        </div>

        <div className="my-9 text-center">
          {SUPPORT_URL ? (
            <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className={sealBtn}>
              ♥ Support {APP_NAME}
            </a>
          ) : (
            <span className={`${sealBtn} pointer-events-none opacity-60`} aria-disabled="true">
              ♥ Donations open soon
            </span>
          )}
          <p className={`mt-3 text-xs italic ${INK.faded}`}>Opens in your browser. Paying happens there, never inside the app.</p>
        </div>

        <InkHeading>Other ways to help</InkHeading>
        <ul className="ml-5 list-disc space-y-1.5 text-[15px] leading-relaxed text-ink marker:text-ink-faint">
          <li>Tell your group, or the people you play with online.</li>
          <li>
            Found a bug, or wish it did something? Tell me under{" "}
            <Link to="/About" className="underline decoration-dotted underline-offset-2 hover:text-rubric">
              About
            </Link>
            .
          </li>
          <li>Share what you made with it: a campaign, a character, a session.</li>
        </ul>

        <p className={`mt-8 text-center text-sm italic ${INK.faded}`}>Thank you for playing with {APP_NAME}.</p>
      </ParchmentSheet>
    </div>
  );
}
