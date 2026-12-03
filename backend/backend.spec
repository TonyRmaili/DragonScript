# -*- mode: python ; coding: utf-8 -*-
"""Turns the backend into backend.exe (a folder: backend/dist/backend/).

Run by desktop's `npm run dist`. By hand, from the backend folder:
    .venv-build/Scripts/python -m PyInstaller backend.spec --noconfirm

PyInstaller follows the imports from run_backend.py and packs Python, every
library they reach and the files listed in `datas` (they keep their place
under app/, so app/paths.py finds them the same way it does in development).
Libraries that load parts of themselves by name (lancedb, pyarrow, uvicorn,
keyring) are collected whole, or PyInstaller would miss those parts.
"""

from PyInstaller.utils.hooks import collect_all, collect_submodules

# Files the app reads, packed next to the code.
datas = [
    ("app/default_campaign_instructions.md", "app"),
    ("app/default_assistant_instructions.md", "app"),
    ("app/catalogue_data", "app/catalogue_data"),  # the SRD catalogue (paths.CATALOGUE)
]
binaries = []
hiddenimports = [
    "keyring.backends.Windows",
    # app modules imported inside functions or by name
    *collect_submodules("app", filter=lambda name: not name.startswith(("app.data_cleaning", "app.experimental", "app.inspect_data"))),
    *collect_submodules("uvicorn"),
]
for package in ("lancedb", "pyarrow", "fictional_names"):
    d, b, h = collect_all(package)
    datas += d
    binaries += b
    hiddenimports += h

a = Analysis(
    ["run_backend.py"],
    pathex=["."],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    # The cleaners and test scripts aren't part of the app.
    excludes=["app.data_cleaning", "app.experimental", "app.inspect_data", "tkinter", "matplotlib", "torch", "IPython"],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="backend",
    console=True,  # its messages go to the app's log; the window stays hidden (main.js)
    upx=False,
)
coll = COLLECT(exe, a.binaries, a.datas, name="backend", upx=False)
