"""Each profile's OpenAI key, kept in the computer's own password vault.

The key is pasted into Settings → AI & API keys once. It is stored with
the `keyring` library, which uses the operating system's vault: Windows
Credential Manager, the macOS Keychain, or the Secret Service on Linux.
The vault keeps it encrypted with your login, and it is in no file of the
app, so it isn't synced by OneDrive, copied with a profile folder, or put
in a backup or an export.

The key never leaves the server again: the page only ever gets its last
four characters ("sk-…abcd").

Without a key the AI features are locked: ai_for() refuses, with a reason
that says where to add one. OpenAIApi() with no key reads .env, but only
the data cleaners call it that way: the app always goes through ai_for(),
so no saved key means no AI, even when .env has a key.
"""

import re
import sys

from fastapi import HTTPException

from app import paths
from app.open_ai_api import OpenAIApi

VAULT = paths.APP_NAME  # the vault's name for this app's keys; one entry per profile
KEY_SHAPE = re.compile(r"^sk-[A-Za-z0-9_\-]{20,300}$")
NO_KEY = "Add your OpenAI API key in Settings → AI & API keys first."


def _keyring():
    try:
        import keyring  # here, so a missing library only locks the AI features
    except ImportError:
        raise HTTPException(status_code=500, detail="The keyring library is missing: py -m pip install keyring")
    # On Windows, name the vault outright: keyring otherwise finds it through
    # package metadata, which the packed backend.exe may not carry.
    if sys.platform == "win32":
        from keyring.backends.Windows import WinVaultKeyring

        if not isinstance(keyring.get_keyring(), WinVaultKeyring):
            keyring.set_keyring(WinVaultKeyring())
    return keyring


def _vault_error(e: Exception) -> HTTPException:
    return HTTPException(status_code=500, detail=f"This computer's password vault couldn't be used: {e}")


def get_key(profile_name: str) -> str | None:
    keyring = _keyring()
    try:
        return keyring.get_password(VAULT, profile_name)
    except Exception as e:  # no vault on this computer, or it refused
        raise _vault_error(e)


def set_key(profile_name: str, key: str) -> None:
    keyring = _keyring()
    try:
        keyring.set_password(VAULT, profile_name, key)
    except Exception as e:
        raise _vault_error(e)


def remove_key(profile_name: str) -> None:
    keyring = _keyring()
    try:
        keyring.delete_password(VAULT, profile_name)
    except keyring.errors.PasswordDeleteError:
        pass  # there was none
    except Exception as e:
        raise _vault_error(e)


def move_key(old: str, new: str) -> None:
    """A renamed profile keeps its key. Removed first, then saved again:
    Windows' vault ignores case, so for "bisi" → "Bisi" saving first and
    removing after would remove the key just saved."""
    key = get_key(old)
    if key:
        remove_key(old)
        set_key(new, key)


def clean_key(key: str) -> str:
    key = (key or "").strip()
    if not KEY_SHAPE.match(key):
        raise HTTPException(status_code=400, detail="That doesn't look like an OpenAI API key (they start with sk-)")
    return key


def hint(key: str | None) -> str | None:
    """What the page may see of a key: its start and last four characters."""
    return f"sk-…{key[-4:]}" if key else None


def ai_for(profile_name: str) -> OpenAIApi:
    """The OpenAI helper with this profile's key, or a 400 that says to add one."""
    key = get_key(profile_name)
    if not key:
        raise HTTPException(status_code=400, detail=NO_KEY)
    return OpenAIApi(api_key=key)


def check(key: str) -> tuple[bool, str]:
    """Does OpenAI accept the key? Listing the models costs nothing."""
    try:
        OpenAIApi(api_key=key).client.models.list()
    except Exception as e:  # wrong key, no network, OpenAI down…
        name = type(e).__name__
        if name == "AuthenticationError":
            return False, "OpenAI doesn't accept this key"
        if name == "APIConnectionError":
            return False, "Couldn't reach OpenAI (is the internet on?)"
        return False, f"The check didn't work: {e}"
    return True, "OpenAI accepts this key"
