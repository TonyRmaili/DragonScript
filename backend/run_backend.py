"""Starts the backend the way the desktop app will: backend.exe is this
script, frozen by PyInstaller, and the Electron shell runs it with a port
and the folders to use (app/paths.py):

    DESKTOP_DATA_DIR=...  DESKTOP_FRONTEND_DIR=...  backend.exe --port 8765

Development doesn't need it: keep using `uvicorn app.main:app --reload`.
To try the app the way it will run (built pages served by FastAPI), run
`npm run build` in frontend, then from the backend folder in Git Bash:

    DESKTOP_FRONTEND_DIR=../frontend/dist py run_backend.py

and open http://127.0.0.1:8765. (Your data stays where it is: without
DESKTOP_DATA_DIR it is still backend/app/database.)

It only ever listens on 127.0.0.1, this computer itself: other machines on
your network can't reach it. (0.0.0.0 would open it to the whole network.)
"""

import argparse

import uvicorn

HOST = "127.0.0.1"


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the app's backend")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()

    from app.main import app  # after the arguments, so --help is quick

    uvicorn.run(app, host=HOST, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
