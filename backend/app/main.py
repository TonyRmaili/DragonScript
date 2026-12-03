from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
import os

from app import paths
from app.character_files import list_characters
from app.local_guard import LocalOnly
from app.profiles import CurrentUser

from app.routers.minions import router as minions_router
from app.routers.campaigns import router as campaign_router
from app.routers.encounters import router as encounter_router
from app.routers.groups import router as group_router
from app.routers.templates import router as template_router
from app.routers.tables import router as table_router
from app.routers.dice import router as dice_router
from app.routers.catalogues import router as catalogue_router
from app.routers.characters import router as character_router
from app.routers.ai import router as ai_router
from app.routers.assistant import router as assistant_router
from app.routers.profiles import router as profiles_router
from app.routers.about import router as about_router
# uvicorn app.main:app --reload



#------------------------Setup-----------------------------
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    # PATCH is needed for saving characters (PATCH /character/{id}).
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
    # allow_headers=["*"]
)

# Big responses (the catalogues: monsters are 16 MB of JSON) go out gzipped:
# about 2.6 MB. Level 5 is fast (~0.3 s on the monsters) and nearly as small as 9.
class GZipExceptStreams(GZipMiddleware):
    """GZip for everything but streamed answers: compression collects text
    into big blocks before sending, which would hold a streamed answer back
    until the end."""

    STREAMED = {"/assistant/ask"}

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and scope["path"] in self.STREAMED:
            await self.app(scope, receive, send)
            return
        await super().__call__(scope, receive, send)


app.add_middleware(GZipExceptStreams, minimum_size=1024, compresslevel=5)

# The localhost lock (app/local_guard.py): requests from other websites,
# or sent to any address but localhost, are refused before anything else.
app.add_middleware(LocalOnly)

app.include_router(minions_router)
app.include_router(campaign_router)
app.include_router(encounter_router)
app.include_router(template_router)
app.include_router(group_router)
app.include_router(table_router)
app.include_router(dice_router)
app.include_router(catalogue_router)
app.include_router(character_router)
app.include_router(ai_router)
app.include_router(assistant_router)
app.include_router(profiles_router)
app.include_router(about_router)


# The Content-Security-Policy tells the page what it may load: only its own
# address, so a note can't pull in a script or a picture from elsewhere.
@app.middleware("http")
async def csp_middleware(request, call_next):
    resp = await call_next(request)
    if paths.DESKTOP:
        resp.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; "
            "connect-src 'self';"
        )
    elif os.getenv("ENV", "development") == "development":
        resp.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-eval'; "       # ← allow eval in DEV
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; "
            "connect-src 'self' http://localhost:5173 http://localhost:8000 ws://localhost:5173;"
        )
    return resp


# ------------------------Profile-----------------------------
# Who is using the app: app/profiles.py (no logins; the profile in use is
# kept on the server). Making, switching, renaming: routers/profiles.py.

@app.get("/me", tags=["profiles"])
def read_me(current_user: CurrentUser):
    """The profile in use, with its characters (409 when there's no profile yet)."""
    return {
        **current_user.model_dump(),
        "characters": [c.model_dump() for c in list_characters(current_user)],
    }


# Damage, healing, rests and XP moved to app/routers/characters.py
# (POST /character/{id}/hp, /character/{id}/rest, /character/rest,
# /character/experience), with the rules in app/builder/play.py.


# ------------------------The pages (desktop app)-----------------------------
# In the desktop app FastAPI also serves the built React pages
# (paths.FRONTEND = frontend/dist), so the page and the API share one
# address. Any other path is a page of the app (/Settings, /MainCampaigns…):
# React Router draws it, so index.html is sent. Registered last, so every
# API route above wins. In development Vite serves the pages instead.

if paths.FRONTEND:
    _pages = paths.FRONTEND.resolve()

    @app.get("/{page:path}", include_in_schema=False)
    def pages(page: str):
        file = (_pages / page).resolve()
        if page and file.is_file() and file.is_relative_to(_pages):  # never a file outside dist
            return FileResponse(file)
        return FileResponse(_pages / "index.html")
