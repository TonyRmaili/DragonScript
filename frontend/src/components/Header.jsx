import React from "react";
import { Link } from "react-router-dom";

import CreateCharLogo from "../assets/createChar.svg";
import LogOutLogo from "../assets/logout.svg";

import useProfileStore from "../store/ProfileStore";

/* The header bar. Its look is the theme's (wc-banner in themes.css): in
   parchment, the angel-and-demon banner — angel pinned left, demon pinned
   right, parchment repeating between, so it fits any screen width; in
   classic, a plain slate bar. Text is ink, rubric on hover. */

const linkCls = "flex flex-col items-center leading-tight transition-colors hover:text-rubric";

// Placeholder icons for Support and About until the final header icons.
const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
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
          <img src={CreateCharLogo} className="h-8" alt="" />
          <p>Characters</p>
        </Link>
      </div>

      <div className="flex w-[400px] items-center justify-between gap-8 p-2">
        <Link to="/MainCampaigns" className={linkCls}>
          <img src={LogOutLogo} className="h-9" alt="" />
          <p>Campaigns</p>
        </Link>
        <Link to="/CataloguesMain" className={linkCls}>
          <img src={LogOutLogo} className="h-9" alt="" />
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
          <img src={CreateCharLogo} className="h-8" alt="" />
          <p>Settings</p>
          {profile && <span className="max-w-[9rem] truncate text-xs font-normal italic">{profile}</span>}
        </Link>
      </div>
    </div>
  );
}

export default Header;