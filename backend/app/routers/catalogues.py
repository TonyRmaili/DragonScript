"""The catalogues: the shipped entries plus the user's own library.

    shipped   paths.CATALOGUE: what comes with the app (the SRD content).
              Read only; an update replaces it. See _final_files for the
              SRD-only files next to full ones.
    library   paths.LIBRARY/<category>.json: every entry users make here,
              shared by all profiles on this computer. It lives with the
              user's data, so an update never touches it.

A library entry's `source` is whatever the user says it is ("Homebrew",
a book they own, their campaign's name); it is only a label. Whether an
entry is the user's own is decided by where it's stored, never by its
source: the list response keeps the two apart.

Every category has the same four routes:

    GET    /catalogue/<category>          {"original": [...], "library": [...]}
    POST   /catalogue/<category>          a new library entry (gets an id)
    PUT    /catalogue/<category>/<id>     replace a library entry
    DELETE /catalogue/<category>/<id>     remove a library entry

and GET /catalogue/sources lists the sources used in the library, for
the Source field's suggestions.
"""

import json
import os
import re
import threading
import uuid

from fastapi import APIRouter, HTTPException, Response, status

from app import paths

FINAL_PATH = paths.CATALOGUE
LIBRARY_PATH = paths.LIBRARY

router = APIRouter(prefix="/catalogue", tags=["catalogue"])

# category (also its address and its file's name): what one entry is
# called in messages.
CATEGORIES = {
    "classes": "Class",
    "subclasses": "Subclass",
    "feats": "Feat",
    "backgrounds": "Background",
    "optionalfeatures": "Optional feature",
    "spells": "Spell",
    "monsters": "Monster",
    "items": "Item",
    "races": "Race",
    "rules": "Entry",
    "lore": "Entry",
    "toolkit": "Entry",
}

DEFAULT_SOURCE = "Homebrew"
MAX_SOURCE = 80


# ── The shipped entries ───────────────────────────────────────────────


def load_final(category: str) -> list:
    """The shipped entries of a category (see _final_files). A category
    that isn't shipped is empty.

    Entries from the SRD-only files get `_from_srd: true`, so the page
    shows them as "SRD 5.1" / "SRD 5.2" instead of their book. When a
    full file has an entry with the same id, the full one is kept and the
    SRD copy is left out: they are the same entry, and two entries with
    one id would mix each other up wherever the app looks entries up by
    id (builder, sheets, lists)."""
    out = []
    full_ids = set()
    for f, srd_only in _final_files(category):  # full files come first
        for entry in json.loads(f.read_text(encoding="utf-8")):
            entry_id = entry.get("id")
            if not srd_only:
                if entry_id:
                    full_ids.add(entry_id)
            elif entry_id and entry_id in full_ids:
                continue
            else:
                entry["_from_srd"] = True
            out.append(entry)
    return out


# The shipped data is big (monsters: 16 MB as JSON). Reading and parsing
# it on every request took ~1 s, and FastAPI's jsonable_encoder another
# ~2.4 s. So it's kept here already written as JSON bytes, made again only
# when one of its files changes, and the response is put together from
# bytes. The library is small and read fresh every time. (Responses are
# gzipped by the middleware in main.py.)
_FINAL_BYTES: dict = {}  # category -> (files' (name, mtime, size), JSON bytes)


def _final_files(category: str) -> list:
    """[(file, srd_only)] for a category: the full data first, then the
    SRD-only data. Each is catalogue_data/<name>.json, or a <name>/ folder
    with one file per book for the big ones:

        spells/phb.json        full        (srd_only False)
        spells_srd/phb.json    SRD only    (srd_only True)

    The app ships only the _srd ones. Either, both or neither may be
    there; see load_final for what happens when both are."""
    files = []
    for name, srd_only in ((category, False), (f"{category}_srd", True)):
        folder = FINAL_PATH / name
        single = FINAL_PATH / f"{name}.json"
        if folder.is_dir():
            files += [(f, srd_only) for f in sorted(folder.glob("*.json"))]
        elif single.is_file():
            files.append((single, srd_only))
    return files


def final_bytes(category: str) -> bytes:
    """The shipped <category> as compact JSON bytes, cached until a file changes."""
    stamp = tuple((str(f), f.stat().st_mtime_ns, f.stat().st_size) for f, _ in _final_files(category))
    hit = _FINAL_BYTES.get(category)
    if hit and hit[0] == stamp:
        return hit[1]
    raw = _dumps(load_final(category))
    _FINAL_BYTES[category] = (stamp, raw)
    return raw


def _dumps(value) -> bytes:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


# ── The library ───────────────────────────────────────────────────────

# Routes run side by side (FastAPI runs plain functions in threads): one
# change to the library at a time, so two saves can't undo each other.
_lock = threading.Lock()


def _library_file(category: str):
    return LIBRARY_PATH / f"{category}.json"


def load_library(category: str) -> list:
    try:
        data = json.loads(_library_file(category).read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return []
    return data if isinstance(data, list) else []


def _save_library(category: str, entries: list) -> None:
    """Written to a side file first, then swapped in: a crash halfway
    leaves the old file whole, never half a file."""
    path = _library_file(category)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(entries, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


def clean_source(value) -> str:
    """The user's source label, tidied: spaces squeezed, at most 80
    characters, "Homebrew" when empty."""
    text = re.sub(r"\s+", " ", str(value or "")).strip()[:MAX_SOURCE].strip()
    return text or DEFAULT_SOURCE


def _prepare(category: str, payload: dict, entry_id: str) -> dict:
    payload = dict(payload)
    payload.pop("visibility", None)  # no longer a thing: the library is one place
    payload.pop("created_by", None)
    payload.pop("_mine", None)  # the page's own mark for "yours"
    payload.pop("_from_srd", None)  # load_final's mark, for shipped entries only
    payload["id"] = entry_id
    payload["source"] = clean_source(payload.get("source"))
    if category == "classes":
        _point_subclass_pick(payload)
    return payload


def _point_subclass_pick(cls: dict) -> None:
    """A class's subclass pick ({"grant": "subclass"}) lists the subclasses
    whose class_id is the class's own id, which a new class only gets here."""
    for row in cls.get("progression") or []:
        for choice in row.get("choices") or []:
            if choice.get("grant") == "subclass":
                choice["from"] = cls["id"]


def create_entry(category: str, payload: dict) -> dict:
    entry = _prepare(category, payload, str(uuid.uuid4()))
    with _lock:
        entries = load_library(category)
        entries.append(entry)
        _save_library(category, entries)
    return entry


def update_entry(category: str, entry_id: str, payload: dict, what: str) -> dict:
    entry = _prepare(category, payload, entry_id)
    with _lock:
        entries = load_library(category)
        at = next((i for i, e in enumerate(entries) if isinstance(e, dict) and e.get("id") == entry_id), None)
        if at is None:
            raise HTTPException(status_code=404, detail=f"{what} not found in your library")
        entries[at] = entry  # same place in the list
        _save_library(category, entries)
    return entry


def delete_entry(category: str, entry_id: str, what: str) -> Response:
    with _lock:
        entries = load_library(category)
        kept = [e for e in entries if not (isinstance(e, dict) and e.get("id") == entry_id)]
        if len(kept) == len(entries):
            raise HTTPException(status_code=404, detail=f"{what} not found in your library")
        _save_library(category, kept)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ── Routes ────────────────────────────────────────────────────────────


def catalogue_list(category: str) -> Response:
    """{"original": the shipped entries, "library": the user's} for a page."""
    body = b"".join([b'{"original":', final_bytes(category), b',"library":', _dumps(load_library(category)), b"}"])
    return Response(content=body, media_type="application/json")


@router.get("/sources")
def library_sources():
    """Every source used in the library, most used first (the Source
    field suggests them, so a book's entries keep one spelling)."""
    counts: dict[str, int] = {}
    spelled: dict[str, str] = {}  # lower case -> the spelling seen most
    for category in CATEGORIES:
        for entry in load_library(category):
            if isinstance(entry, dict) and entry.get("source"):
                name = str(entry["source"])
                key = name.lower()
                counts[key] = counts.get(key, 0) + 1
                spelled.setdefault(key, name)
    return sorted((spelled[k] for k in counts), key=lambda s: (-counts[s.lower()], s.lower()))


def _routes(category: str, what: str) -> None:
    @router.get(f"/{category}", name=f"list_{category}")
    def get_list():
        return catalogue_list(category)

    @router.post(f"/{category}", status_code=status.HTTP_201_CREATED, name=f"create_{category}")
    def create(payload: dict):
        return create_entry(category, payload)

    @router.put(f"/{category}/{{entry_id}}", name=f"update_{category}")
    def update(entry_id: str, payload: dict):
        return update_entry(category, entry_id, payload, what)

    @router.delete(f"/{category}/{{entry_id}}", status_code=status.HTTP_204_NO_CONTENT, name=f"delete_{category}")
    def delete(entry_id: str):
        return delete_entry(category, entry_id, what)


for _category, _what in CATEGORIES.items():
    _routes(_category, _what)
