"""Profiles: who is using the app. They replace the old accounts and logins.

A profile is only a name, with no password and no email. Everyone who uses
this computer can open the files anyway, so a password would only get in
the way. Each profile has its own folder, named after it:

    save_files/profiles.json      the list, and which profile is in use
    save_files/<name>/            that profile's characters, campaigns, chats…

profiles.json:

    {"active": "bisi", "next_id": 3,
     "profiles": [{"id": 1, "name": "bisi", "selected_campaign": "Salt"}, ...]}

The profile in use is kept here, on the server, so the browser doesn't
send anything to say who it is: every route works on the active profile
(CurrentUser). Switching profiles (Settings) changes "active"; the page
then reloads, so nothing of the old profile stays on screen.

Renaming a profile renames its folder and its OpenAI key's entry in the
vault (app/api_keys.py). Deleting one deletes its folder and its key.
(The catalogue library is shared by every profile, so neither touches
it.) Both refuse a name that isn't in the list, so a crafted name
like "../.." can never reach other folders.
"""

import json
import os
import re
import shutil
import threading
from pathlib import Path
from typing import Annotated

from fastapi import Depends, HTTPException
from pydantic import BaseModel

from app import api_keys, paths

SAVE_FILES = paths.SAVE_FILES
PROFILES_FILE = SAVE_FILES / "profiles.json"

NAME_MAX = 40
# Letters (any language: å, é, 漢…), digits, spaces, - _ and '. No dots or
# slashes, so a name is always a plain folder name.
NAME_OK = re.compile(r"^[\w\- ']+$")
# Names Windows won't allow as a folder.
WINDOWS_RESERVED = {"con", "prn", "aux", "nul", *(f"com{i}" for i in range(1, 10)), *(f"lpt{i}" for i in range(1, 10))}

_lock = threading.Lock()  # one change to profiles.json at a time


class Profile(BaseModel):
    id: int
    name: str
    selected_campaign: str | None = None


# ---------- the file ----------

def _load() -> dict:
    try:
        data = json.loads(PROFILES_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        data = {}
    except (OSError, json.JSONDecodeError):
        raise HTTPException(status_code=500, detail="profiles.json could not be read")
    return {
        "active": data.get("active"),
        "next_id": int(data.get("next_id") or 1),
        "profiles": [p for p in data.get("profiles", []) if isinstance(p, dict) and p.get("name")],
    }


def _save(data: dict) -> None:
    """Write to a temp file, then swap it in: a crash never leaves half a file."""
    SAVE_FILES.mkdir(parents=True, exist_ok=True)
    tmp = PROFILES_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=4, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, PROFILES_FILE)


def _find(data: dict, name: str) -> dict | None:
    # Windows folder names ignore case, so "Bisi" and "bisi" are the same profile.
    return next((p for p in data["profiles"] if p["name"].lower() == name.lower()), None)


def _folder(name: str) -> Path:
    return SAVE_FILES / name


def clean_name(name: str) -> str:
    name = " ".join(str(name or "").split())  # no spaces at the ends, none doubled
    if not name:
        raise HTTPException(status_code=400, detail="A profile needs a name")
    if len(name) > NAME_MAX:
        raise HTTPException(status_code=400, detail=f"A profile name can be at most {NAME_MAX} characters")
    if not NAME_OK.match(name) or name.lower() in WINDOWS_RESERVED:
        raise HTTPException(status_code=400, detail="Use letters, digits, spaces, - _ and ' in a profile name")
    return name


# ---------- who is using the app ----------

def get_current_user() -> Profile:
    """The active profile. No profile yet (a new app): 409, and the app shows
    "make a profile"."""
    data = _load()
    active = _find(data, data["active"]) if data["active"] else None
    if active is None:
        raise HTTPException(status_code=409, detail="No profile yet")
    return Profile(**active)


CurrentUser = Annotated[Profile, Depends(get_current_user)]


def listing() -> dict:
    data = _load()
    active = _find(data, data["active"]) if data["active"] else None
    return {
        "active": active["name"] if active else None,
        "profiles": sorted(({"id": p["id"], "name": p["name"]} for p in data["profiles"]), key=lambda p: p["name"].lower()),
    }


def set_selected_campaign(profile: Profile, campaign: str | None) -> None:
    """The campaign last opened on the Campaigns page (None = forget it)."""
    with _lock:
        data = _load()
        entry = _find(data, profile.name)
        if entry is not None:
            entry["selected_campaign"] = campaign
            _save(data)


# ---------- make, switch, rename, delete ----------

def create(name: str) -> dict:
    """A new profile, which becomes the one in use. A folder of that name
    already in save_files (copied in by hand, say) becomes its folder."""
    name = clean_name(name)
    with _lock:
        data = _load()
        if _find(data, name):
            raise HTTPException(status_code=409, detail=f'There is already a profile called "{name}"')
        entry = {"id": data["next_id"], "name": name, "selected_campaign": None}
        (_folder(name) / "campaigns").mkdir(parents=True, exist_ok=True)
        data["profiles"].append(entry)
        data["next_id"] += 1
        data["active"] = name
        _save(data)
    return entry


def switch(name: str) -> None:
    with _lock:
        data = _load()
        entry = _find(data, name)
        if entry is None:
            raise HTTPException(status_code=404, detail="Profile not found")
        data["active"] = entry["name"]
        _save(data)


def rename(old: str, new: str) -> dict:
    new = clean_name(new)
    with _lock:
        data = _load()
        entry = _find(data, old)
        if entry is None:
            raise HTTPException(status_code=404, detail="Profile not found")
        other = _find(data, new)
        if other is not None and other is not entry:
            raise HTTPException(status_code=409, detail=f'There is already a profile called "{new}"')
        if entry["name"] == new:
            return entry
        try:
            # A change of case only ("bisi" → "Bisi") is fine on Windows too.
            _folder(entry["name"]).rename(_folder(new))
        except OSError as e:  # a file in it still open, e.g. by another program
            raise HTTPException(status_code=409, detail=f"The profile's folder couldn't be renamed: {e}")
        _vault(api_keys.move_key, entry["name"], new)
        if data["active"] and data["active"].lower() == entry["name"].lower():
            data["active"] = new
        entry["name"] = new
        _save(data)
    return entry


def delete(name: str) -> None:
    """The profile and its whole folder. Another profile becomes the
    active one, if there is one."""
    with _lock:
        data = _load()
        entry = _find(data, name)
        if entry is None:
            raise HTTPException(status_code=404, detail="Profile not found")
        folder = _folder(entry["name"])
        if folder.exists():
            try:
                shutil.rmtree(folder)
            except OSError as e:
                raise HTTPException(status_code=409, detail=f"The profile's folder couldn't be deleted: {e}")
        _vault(api_keys.remove_key, entry["name"])
        data["profiles"].remove(entry)
        if data["active"] and data["active"].lower() == entry["name"].lower():
            data["active"] = data["profiles"][0]["name"] if data["profiles"] else None
        _save(data)


def _vault(change, *names) -> None:
    """Move or remove the profile's key. A computer without a working vault
    has no keys to move, so that never stops a rename or a delete."""
    try:
        change(*names)
    except HTTPException:
        pass

