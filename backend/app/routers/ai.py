"""The AI settings (Settings → AI & API keys) and today's usage (the
assistant shows it under the chat box). The budget itself: app/ai_usage.py;
the key: app/api_keys.py.

    GET    /ai/key          {"saved": bool, "hint": "sk-…abcd" | null}  (never the key)
    PUT    /ai/key          {"key"} → saved in the vault, after OpenAI accepts it
    POST   /ai/key/test     {"ok", "message"}: does OpenAI still accept the saved key?
    DELETE /ai/key
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app import ai_usage, api_keys
from app.profiles import CurrentUser


router = APIRouter(prefix="/ai", tags=["ai"])


# ---------- the profile's OpenAI key ----------

@router.get("/key")
def get_key(current_user: CurrentUser):
    key = api_keys.get_key(current_user.name)
    return {"saved": bool(key), "hint": api_keys.hint(key)}


class KeyRequest(BaseModel):
    key: str = Field(max_length=400)


@router.put("/key")
def save_key(payload: KeyRequest, current_user: CurrentUser):
    """Checked with OpenAI first, so a typo is caught right away."""
    key = api_keys.clean_key(payload.key)
    ok, message = api_keys.check(key)
    if not ok:
        raise HTTPException(status_code=400, detail=message)
    api_keys.set_key(current_user.name, key)
    return {"saved": True, "hint": api_keys.hint(key)}


@router.post("/key/test")
def test_key(current_user: CurrentUser):
    key = api_keys.get_key(current_user.name)
    if not key:
        return {"ok": False, "message": api_keys.NO_KEY}
    ok, message = api_keys.check(key)
    return {"ok": ok, "message": message}


@router.delete("/key")
def remove_key(current_user: CurrentUser):
    api_keys.remove_key(current_user.name)
    return {"saved": False, "hint": None}


# ---------- today's use ----------


@router.get("/usage")
def get_usage(current_user: CurrentUser, utc_offset: int = Query(0, ge=-14 * 60, le=14 * 60)):
    """Today's tokens. The browser says what its clock is, so "today" is the user's."""
    ai_usage.set_offset(current_user.name, utc_offset)
    return ai_usage.usage(current_user.name)


class LimitRequest(BaseModel):
    daily_limit: int | None = Field(default=None, ge=0, le=100_000_000)  # None = no limit


@router.put("/limit")
def set_limit(payload: LimitRequest, current_user: CurrentUser):
    ai_usage.set_limit(current_user.name, payload.daily_limit)
    return ai_usage.usage(current_user.name)
