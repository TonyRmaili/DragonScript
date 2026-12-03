"""About the app (pages/About.jsx): its version, and "Send a report".

A report (a bug, a wish, or anything else) goes to the developer's Google
Form, the same way the form's own Send button would send it: a POST to
the form's formResponse address, one field per question. A script in the
form (Apps Script, on Google's side) emails each one on.

The form's address and its question ids are not secrets: all they can do
is add answers to that one form. No password or key ships with the app.
Spam is the worst anyone can do with them, which is why the form belongs
to an account kept just for reports.
"""

import re
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from app import paths

router = APIRouter(prefix="/about", tags=["about"])

# The form: its id is in its address, docs.google.com/forms/d/e/<FORM_ID>/…
FORM_ID = "1FAIpQLSfmM7bdPqUu8qnaNKk4HPGQoAba2rHcyBi5LTcHBsGpE1BMBA"
FORM_URL = f"https://docs.google.com/forms/d/e/{FORM_ID}/formResponse"

# Each question's hidden id (entry.<number>), from the form's pre-filled
# link. None until filled in: reports answer "not set up yet".
ENTRY = {
    "kind": "entry.1862552585",  # Type: Bug / Wish / Other
    "message": "entry.717584924",  # Message
    "reply_to": "entry.1605958782",  # Reply email
    "version": "entry.67101622",  # Version
}

# The form's own option words, exactly as written in it.
KINDS = {"bug": "Bug", "wish": "Wish", "other": "Other"}

MAX_MESSAGE = 5000  # characters
TIMEOUT_S = 15
WAIT_S = 20  # between two reports: a double click sends one, not two
_last_sent = 0.0

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Report(BaseModel):
    kind: Literal["bug", "wish", "other"]
    message: str = Field(max_length=MAX_MESSAGE)
    reply_to: str | None = Field(default=None, max_length=200)

    @field_validator("message")
    @classmethod
    def _has_text(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Write something first")
        return v

    @field_validator("reply_to")
    @classmethod
    def _email_or_none(cls, v: str | None) -> str | None:
        v = (v or "").strip()
        if not v:
            return None
        if not _EMAIL.match(v):
            raise ValueError("That email address doesn't look right")
        return v


@router.get("")
def about():
    """The app's name and version (the version comes from the desktop app;
    in development it's "dev")."""
    return {"name": paths.APP_NAME, "version": paths.APP_VERSION, "reports": None not in ENTRY.values()}


@router.post("/report", status_code=204)
def send_report(report: Report):
    global _last_sent
    if None in ENTRY.values():
        raise HTTPException(503, "Reports aren't set up in this version yet.")

    wait = WAIT_S - (time.monotonic() - _last_sent)
    if wait > 0:
        raise HTTPException(429, f"One moment: you can send another report in {int(wait) + 1} seconds.")

    fields = {
        ENTRY["kind"]: KINDS[report.kind],
        ENTRY["message"]: report.message,
        ENTRY["version"]: paths.APP_VERSION,
    }
    if report.reply_to:
        fields[ENTRY["reply_to"]] = report.reply_to

    request = urllib.request.Request(
        FORM_URL,
        data=urllib.parse.urlencode(fields).encode("utf-8"),
        headers={"Content-Type": "application/x-www-form-urlencoded", "User-Agent": f"{paths.APP_NAME}/{paths.APP_VERSION}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as answer:
            status = answer.status
    except urllib.error.HTTPError as e:
        status = e.code
    except (urllib.error.URLError, TimeoutError, OSError):
        raise HTTPException(503, "Couldn't reach the internet. Check your connection and try again.")

    if status != 200:
        # 400: the form's questions changed; 401: the form wants a sign-in.
        raise HTTPException(502, f"The report wasn't accepted (the form answered {status}). Please try again later.")
    _last_sent = time.monotonic()
