import React from "react";
import { Link } from "react-router-dom";

import useProfileStore from "../store/ProfileStore";

/* The header bar. Its look is the theme's (wc-banner in themes.css): in
   parchment, the angel-and-demon banner — angel pinned left, demon pinned
   right, parchment repeating between, so it fits any screen width; in
   classic, a plain slate bar. Text is ink, rubric on hover. */

const linkCls = "flex flex-col items-center leading-tight transition-colors hover:text-rubric";

// The header's icons, drawn here as line art in the text's own colour
// (made for DragonScript; no outside icon files or licences).
const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

// Characters: a figure in a hood.
const CharacterIcon = () => (
  <svg {...svg} className="h-8 w-8">
    <path d="M6.5 15.5C6 9 8.5 3.5 12 3.5s6 5.5 5.5 12" />
    <circle cx="12" cy="10.3" r="2.6" />
    <path d="M4.5 20.5c.7-3.4 3.6-5.6 7.5-5.6s6.8 2.2 7.5 5.6" />
  </svg>
);
// Campaigns: a folded map with a route to an X.
const CampaignIcon = () => (
  <svg {...svg} className="h-8 w-8">
    <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
    <path d="M9 4v13.5M15 6.5V20" />
    <path d="M5.5 15c1.2-1.8 2.2-2.4 3.5-2.2" strokeDasharray="1.2 1.8" />
    <path d="M17 9.5l2 2M19 9.5l-2 2" />
  </svg>
);
// Catalogues: an open book.
const BookIcon = () => (
  <svg {...svg} className="h-8 w-8">
    <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" />
    <path d="M12 6.5v13M6 8.5c1.6-.2 2.9 0 4 .6M6 11.5c1.6-.2 2.9 0 4 .6M14 9.1c1.1-.6 2.4-.8 4-.6M14 12.1c1.1-.6 2.4-.8 4-.6" />
  </svg>
);
// Settings: a cog.
const CogIcon = () => (
  <svg {...svg} className="h-8 w-8">
    <circle cx="12" cy="12" r="6.2" />
    <circle cx="12" cy="12" r="2.4" />
    <path d="M12 5.8V3.6M16.4 7.6l1.6-1.6M18.2 12h2.2M16.4 16.4l1.6 1.6M12 18.2v2.2M7.6 16.4 6 18M5.8 12H3.6M7.6 7.6 6 6" strokeWidth="2.8" strokeLinecap="butt" />
  </svg>
);
const HeartIcon = () => (
  <svg {...svg} className="h-8 w-8">
    <path d="M12 20s-7-4.4-8.8-8.6C1.9 8.2 3.7 5 6.9 5c2 0 3.3 1.1 4.1 2.4C11.8 6.1 13.1 5 15.1 5c3.2 0 5 3.2 3.7 6.4C19 15.6 12 20 12 20z" />
  </svg>
);
const InfoIcon = () => (
  <svg {...svg} className="h-8 w-8">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.6v.1" />
  </svg>
);

function Header() {
  // The profile in use, under Settings (where profiles are switched).
  const profile = useProfileStore((s) => s.userData?.name);

  return (
    <div className="wc-banner flex h-20 items-center justify-center gap-32 text-base font-bold">
      <div className="flex gap-6 p-2">
        <Link to="/CharactersMain" className={linkCls}>
          <CharacterIcon />
          <p>Characters</p>
        </Link>
      </div>

      <div className="flex w-[400px] items-center justify-between gap-8 p-2">
        <Link to="/MainCampaigns" className={linkCls}>
          <CampaignIcon />
          <p>Campaigns</p>
        </Link>
        <Link to="/CataloguesMain" className={linkCls}>
          <BookIcon />
          <p>Catalogues</p>
        </Link>
      </div>

      <div className="flex items-center gap-10 p-2">
        {/* Support: the donation page, always in reach */}
        <Link to="/Support" className={`${linkCls} text-rubric`} title="Support DragonScript">
          <HeartIcon />
          <p>Support</p>
        </Link>
        <Link to="/About" className={linkCls} title="How to use, send a report, legal">
          <InfoIcon />
          <p>About</p>
        </Link>
        <Link to="/Settings" className={linkCls} title={profile ? `Settings · profile: ${profile}` : "Settings"}>
          <CogIcon />
          <p>Settings</p>
          {profile && <span className="max-w-[9rem] truncate text-xs font-normal italic">{profile}</span>}
        </Link>
      </div>
    </div>
  );
}

export default Header;