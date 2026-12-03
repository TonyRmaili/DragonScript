"""Profiles (Settings → Profiles, and "make a profile" on a new app).
The rules: app/profiles.py.

    GET    /profiles                 {"active": name | null, "profiles": [{"id", "name"}]}
    POST   /profiles                 {"name"} → a new profile, now in use
    PUT    /profiles/active          {"name"} → switch to it
    PUT    /profiles/{name}          {"name": new name} → rename it (and its folder)
    DELETE /profiles/{name}          it, its folder and its shared homebrew

These work without a profile in use (there may be none yet), so they don't
take CurrentUser.
"""

from fastapi import APIRouter, Response, status
from pydantic import BaseModel, Field

from app import profiles

router = APIRouter(prefix="/profiles", tags=["profiles"])


class ProfileName(BaseModel):
    name: str = Field(max_length=200)  # the real limit is checked in profiles.clean_name


@router.get("")
def list_profiles():
    return profiles.listing()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_profile(body: ProfileName):
    entry = profiles.create(body.name)
    return {"id": entry["id"], "name": entry["name"]}


@router.put("/active")
def switch_profile(body: ProfileName):
    profiles.switch(body.name)
    return profiles.listing()


@router.put("/{name}")
def rename_profile(name: str, body: ProfileName):
    entry = profiles.rename(name, body.name)
    return {"id": entry["id"], "name": entry["name"]}


@router.delete("/{name}", status_code=status.HTTP_204_NO_CONTENT)
def delete_profile(name: str):
    profiles.delete(name)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
