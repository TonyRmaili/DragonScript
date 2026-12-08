/* npm run dist        builds the installer for downloads (NSIS .exe)
   npm run dist:store  builds the Microsoft Store package (.appx)

   Both in four steps:

     1. backend/.venv-build   a Python just for building (made the first
                              time), with requirements-build.txt in it
     2. backend.exe           PyInstaller packs the backend (backend.spec)
                              into backend/dist/backend/
     3. the pages             Vite builds the frontend into frontend/dist/
     4. the installer         electron-builder puts it all together in
                              desktop/dist/: DragonScript Setup x.y.z.exe,
                              or for the Store DragonScript x.y.z.appx
                              (unsigned: the Store signs it on upload)

   Each step prints what it does; the first error stops everything. */

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const BACKEND = path.join(ROOT, "backend");
const FRONTEND = path.join(ROOT, "frontend");
const DESKTOP = path.join(ROOT, "desktop");
const WINDOWS = process.platform === "win32";
// "store": the Microsoft Store package; anything else: the normal installer.
const STORE = process.argv[2] === "store";
const VENV = path.join(BACKEND, ".venv-build");
const VENV_PYTHON = WINDOWS ? path.join(VENV, "Scripts", "python.exe") : path.join(VENV, "bin", "python");

function run(title, command, args, cwd) {
  console.log(`\n── ${title} ──\n> ${command} ${args.join(" ")}`);
  // npm and npx are .cmd files on Windows, which only start through the shell.
  // Everything else starts directly: the shell splits a path at its spaces
  // ("Python code"), so a path must never pass through it.
  const shell = WINDOWS && (command === "npm" || command === "npx");
  const r = spawnSync(command, args, { cwd, stdio: "inherit", shell });
  if (r.error) {
    console.error(`\n✗ ${title} couldn't start: ${r.error.message}`);
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error(`\n✗ ${title} failed (exit code ${r.status}). Nothing after it was built.`);
    process.exit(r.status || 1);
  }
}

// 1. The build Python (only the app's libraries, nothing else from your main Python).
if (!fs.existsSync(VENV_PYTHON)) {
  // Windows: the py launcher, asked for Python 3.12 (the version the app is tested with).
  run("Making the build Python (first time only)", WINDOWS ? "py" : "python3", [...(WINDOWS ? ["-3.12"] : []), "-m", "venv", VENV], BACKEND);
}
run("Installing the backend's libraries into it", VENV_PYTHON, ["-m", "pip", "install", "-q", "-r", "requirements-build.txt"], BACKEND);

// 2. backend.exe
run("Packing the backend (PyInstaller)", VENV_PYTHON, ["-m", "PyInstaller", "backend.spec", "--noconfirm"], BACKEND);

// 3. The pages
run("Building the pages (Vite)", "npm", ["run", "build"], FRONTEND);

// 4. The installer, or the Store package (the "appx" settings in package.json)
if (STORE) {
  run("Making the Store package (electron-builder, appx)", "npx", ["electron-builder", "--win", "appx"], DESKTOP);
  console.log(`\n✓ Done: the Store package (.appx) is in ${path.join(DESKTOP, "dist")}. Upload it in Partner Center.`);
} else {
  run("Making the installer (electron-builder)", "npx", ["electron-builder", "--win", "nsis"], DESKTOP);
  console.log(`\n✓ Done: the installer is in ${path.join(DESKTOP, "dist")}`);
}
