/* Facts about the app itself, in one place, for the pages that show them
   (About, Support) and anything later that needs them. */

export const APP_NAME = "DragonScript"; // also in desktop/main.js and backend/app/paths.py

// The donation page (Ko-fi; payments go through PayPal). null = no page:
// the Support page then says donations open soon.
export const SUPPORT_URL = "https://ko-fi.com/dragonscript";

// Where everything a profile makes is kept, in the installed app.
export const DATA_FOLDER = "%APPDATA%\\DragonScript\\data";
