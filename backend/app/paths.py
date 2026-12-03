"""Where the app's files are, in one place.

    DATA       the user's own files: profiles, characters, campaigns, chats,
               homebrew. Always writable.
    app files  what ships with the app: the catalogue, the default prompts,
               the built pages. Read only.

In development nothing moves: DATA is backend/app/database, as before, and
`uvicorn app.main:app --reload` works from any folder.

The desktop app starts the backend (backend.exe = run_backend.py, frozen)
with two environment variables:

    DESKTOP_DATA_DIR      %APPDATA%\\<APP_NAME>     (the user's data)
    DESKTOP_FRONTEND_DIR  the built pages (frontend/dist); FastAPI serves
                          them, so the page and the API share one address

Everything else ships next to this file, so it is found wherever the app
is installed.
"""

import os
from pathlib import Path

APP_NAME = "DragonScript"  # working name: the data folder and the key vault's entry
# The desktop app's version (desktop/package.json), handed over at start; "dev" in development.
APP_VERSION = os.environ.get("DESKTOP_APP_VERSION") or "dev"

_HERE = Path(__file__).resolve().parent  # backend/app

DATA = Path(os.environ.get("DESKTOP_DATA_DIR") or _HERE / "database")
SAVE_FILES = DATA / "save_files"  # profiles.json and a folder per profile
LIBRARY = DATA / "library"  # catalogue entries users make, shared by every profile

# The built pages, only in the desktop app (None in development: Vite serves them).
_frontend = os.environ.get("DESKTOP_FRONTEND_DIR")
FRONTEND = Path(_frontend) if _frontend else None
DESKTOP = bool(os.environ.get("DESKTOP_DATA_DIR"))

# Shipped with the app.
CATALOGUE = _HERE / "catalogue_data"  # the SRD content every install gets (read only)
DEFAULT_CAMPAIGN_INSTRUCTIONS = _HERE / "default_campaign_instructions.md"
DEFAULT_ASSISTANT_INSTRUCTIONS = _HERE / "default_assistant_instructions.md"

# A new data folder starts with what the app writes into.
SAVE_FILES.mkdir(parents=True, exist_ok=True)
LIBRARY.mkdir(parents=True, exist_ok=True)
