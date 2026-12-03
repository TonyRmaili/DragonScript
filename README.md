# DragonScript

A desktop toolkit for fifth edition tabletop roleplaying games, for players and game masters alike. Characters, campaigns, combat and rules in one place, on your own computer.

> **Status:** in development, not released yet. Windows first.

## What it does

- **Characters:** a step-by-step builder (or a random one), and character sheets for play. Open several at once to run a whole party.
- **Catalogues:** races, classes, spells, items, feats, backgrounds, monsters and more from the System Reference Documents 5.1 and 5.2, with filters and search. Add your own entries under any source you like.
- **Campaigns:** notes in a document editor with folders and pictures, statblocks for the party, NPCs and monsters, prepared encounters, an initiative tracker and roll tables.
- **Assistant:** ask questions about the rules or about your own campaign notes, and paint pictures. Uses your own OpenAI API key.
- **Dice tower** with saved loadouts and a roll log.
- **Local first:** no accounts and no servers. Everything you make stays on your computer.

## Running it from source

You need **Windows**, **Python 3.12** and **Node.js 22.12 or newer**.

```bash
# the backend's own Python environment
cd backend
py -3.12 -m venv .venv
source .venv/Scripts/activate        # Git Bash; in cmd: .venv\Scripts\activate
pip install -r requirements.txt

# the pages and the desktop window
cd ../frontend && npm install
cd ../desktop && npm install

# start everything: the backend, the pages (with live reload) and the window
npm run dev:all
```

Keep the backend's environment active (`source backend/.venv/Scripts/activate`) whenever you run `npm run dev:all`.

In development the app keeps its data in `backend/app/database/` (ignored by git).

## Building the installer

```bash
cd desktop
npm run dist
```

This packs the backend into `backend.exe` (PyInstaller, in a separate build environment it makes itself), builds the pages and wraps everything in an installer: `desktop/dist/DragonScript Setup <version>.exe`. The installed app keeps its data in `%APPDATA%\DragonScript\data`.

## How it's put together

| Folder | What's in it |
| --- | --- |
| `backend/` | the server the app talks to: Python, FastAPI. `app/catalogue_data/` is the shipped SRD content |
| `frontend/` | the pages: React, Vite, Tailwind |
| `desktop/` | the window around both: Electron, and the build scripts |
| `tools/` | helpers outside the app (the email script for the report form) |

**Security:** the backend only listens on this computer (`127.0.0.1`) and refuses requests from websites and other addresses. OpenAI keys are kept in Windows' password vault, never in files, and never sent back to the page.

## Support and feedback

- Report a bug or wish for something: **About → Send a report** inside the app.
- Support the project: [ko-fi.com/dragonscript](https://ko-fi.com/dragonscript)

## Legal

DragonScript is an independent tool, compatible with fifth edition. It is not made, endorsed or approved by Wizards of the Coast.

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The SRD content in `backend/app/catalogue_data/` stays under that Creative Commons license.

DragonScript itself: © 2026 TonyRmaili. You may use DragonScript and share unmodified copies of it for free; modifying it or selling it is not allowed. See [LICENSE](LICENSE) for the exact terms.
