/* ═══════════════════════════════════════════════════════════════════
   DragonScript's desktop shell (Electron): the app window.

   Development — the window shows your Vite page, so changes show up live
   just like in the browser:
       cd backend  && py -m uvicorn app.main:app --reload
       cd frontend && npm run dev
       cd desktop  && npm run dev        (this window)
   or all three in one terminal:  cd desktop && npm run dev:all
   (closing the window then stops the other two as well).
   Ctrl+R reloads the page, Ctrl+Shift+I opens the developer tools.
   If Vite isn't running yet, the window says so and keeps trying.

   The installed app (npm run dist builds it) starts its own backend
   instead: backend.exe, on a free port of 127.0.0.1, with the user's data
   in %APPDATA%\DragonScript\data and its messages in ...\logs\backend.log.
   The window then shows the pages the backend serves. Closing the app
   stops the backend.

   Safety, because the window is a full browser:
   - the page gets no Node.js powers (no nodeIntegration, contextIsolation,
     sandbox), so a note can't reach your files through the window
   - links to websites open in your normal browser, never inside the app
   - the window can't be navigated away from the app
   - camera, microphone, location, notifications… are refused; only
     copying to the clipboard is allowed (the assistant's "copy")
   - one copy at a time: starting it again brings the open window forward
   ═══════════════════════════════════════════════════════════════════ */

const { app, BrowserWindow, session, shell } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");

const APP_NAME = "DragonScript"; // the same as APP_NAME in backend/app/paths.py
const DEV = !app.isPackaged;
const DEV_URL = "http://localhost:5173"; // Vite
const RETRY_MS = 1500;
const BACKEND_START_MS = 60000; // the first start unpacks a lot; later ones take a few seconds
const SAVE_GRACE_MS = 1500; // after the window closes, the last saves still reach the backend
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write"]);
// Your icon. The installed app has it built into its .exe (package.json, win.icon);
// development borrows the file, or the window would show Electron's own.
const DEV_ICON = path.join(__dirname, "build", "icon.png");

// Electron keeps its own browser data (local storage, cache) in
// %APPDATA%\<name>. Development gets its own, so it never mixes with the
// installed app's.
app.setName(DEV ? `${APP_NAME} Dev` : APP_NAME);

let win = null;
let appUrl = DEV ? DEV_URL : null; // the installed app: set once its backend runs
let backend = null; // the backend process (installed app only)
let quitting = false;

const isAppPage = (url) => !!appUrl && (url === appUrl || url.startsWith(`${appUrl}/`));

// Only real web addresses go to the browser: never file:, javascript: and the like.
function openOutside(url) {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url);
}

// A page of plain text in the window: waiting, or what went wrong.
function notice(title, text) {
  const html = `<!doctype html><title>${APP_NAME}</title>
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#1c120b;color:#e8d9bd;font:16px Georgia,serif">
<div style="max-width:40rem;text-align:center;padding:2rem"><p style="font-size:20px">${title}</p>
<p style="opacity:.75;line-height:1.5">${text}</p></div>`;
  return "data:text/html;charset=utf-8," + encodeURIComponent(html);
}

/* ---------- the backend (installed app) ---------- */

// A port nobody uses right now: the system picks one for a moment, we take it.
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

// Ask the backend until it answers (or give up).
function waitFor(url, ms) {
  const until = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() > until) reject(new Error("the backend didn't answer in time"));
        else if (!backend) reject(new Error("the backend stopped while starting"));
        else setTimeout(attempt, 250);
      });
      req.setTimeout(2000, () => req.destroy());
    };
    attempt();
  });
}

async function startBackend() {
  const userData = app.getPath("userData"); // %APPDATA%\DragonScript
  const logs = path.join(userData, "logs");
  fs.mkdirSync(logs, { recursive: true });
  const logFile = path.join(logs, "backend.log");
  const log = fs.createWriteStream(logFile, { flags: "w" }); // a fresh log each start

  const port = await freePort();
  const exe = path.join(process.resourcesPath, "backend", process.platform === "win32" ? "backend.exe" : "backend");
  backend = spawn(exe, ["--port", String(port)], {
    env: {
      ...process.env,
      DESKTOP_DATA_DIR: path.join(userData, "data"),
      DESKTOP_FRONTEND_DIR: path.join(process.resourcesPath, "frontend"),
      DESKTOP_APP_VERSION: app.getVersion(), // package.json "version": shown in About, sent with reports
      PYTHONUNBUFFERED: "1", // its messages reach the log at once
    },
    windowsHide: true, // no black console window
  });
  backend.stdout.pipe(log);
  backend.stderr.pipe(log);
  backend.on("exit", (code) => {
    backend = null;
    if (!quitting && win && !win.isDestroyed()) {
      win.loadURL(notice("The app's server stopped.", `Please restart ${APP_NAME}. What happened is in:<br><code>${logFile}</code>`));
    }
    if (!quitting) console.error(`backend stopped (code ${code})`);
  });

  const url = `http://127.0.0.1:${port}`;
  try {
    await waitFor(url, BACKEND_START_MS);
  } catch (e) {
    throw new Error(`${e.message}. What happened is in: ${logFile}`);
  }
  return url;
}

function stopBackend() {
  if (backend) {
    backend.kill();
    backend = null;
  }
}

/* ---------- the window ---------- */

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 640,
    title: APP_NAME,
    backgroundColor: "#1c120b", // the desk colour, so there's no white flash at start
    autoHideMenuBar: true, // Alt shows it
    ...(DEV && fs.existsSync(DEV_ICON) ? { icon: DEV_ICON } : {}),
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.once("ready-to-show", () => win.show());

  // target="_blank" links and window.open(): the normal browser, no new app window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });

  // A link that would leave the app: the normal browser instead.
  win.webContents.on("will-navigate", (event, url) => {
    if (!isAppPage(url)) {
      event.preventDefault();
      openOutside(url);
    }
  });

  // Development: Vite not running (yet). Say so, and try again in a moment.
  win.webContents.on("did-fail-load", (_event, code, _description, url, isMainFrame) => {
    if (!DEV || !isMainFrame || code === -3) return; // -3: one load replaced by another, not a failure
    if (!isAppPage(url)) return;
    win.loadURL(notice("Waiting for the frontend…", "Start it with <code>npm run dev</code> in the frontend folder. This window keeps trying."));
    setTimeout(() => {
      if (win && !win.isDestroyed()) win.loadURL(DEV_URL);
    }, RETRY_MS);
  });

  win.on("closed", () => {
    win = null;
  });
}

async function openApp() {
  createWindow();
  if (DEV) {
    win.loadURL(DEV_URL);
    return;
  }
  win.loadURL(notice("Starting…", "Getting your campaigns and characters ready."));
  try {
    appUrl = await startBackend();
    if (win && !win.isDestroyed()) win.loadURL(appUrl);
  } catch (e) {
    if (win && !win.isDestroyed()) win.loadURL(notice(`${APP_NAME} couldn't start.`, String(e.message)));
  }
}

/* ---------- the app ---------- */

// One copy at a time.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      callback(ALLOWED_PERMISSIONS.has(permission));
    });
    openApp();
    // macOS: clicking the dock icon with no window open makes a new one.
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
        win.loadURL(appUrl || DEV_URL);
      }
    });
  });

  // The window closed: give the last saves a moment to arrive, then stop.
  app.on("window-all-closed", () => {
    if (process.platform === "darwin") return;
    setTimeout(() => app.quit(), DEV ? 0 : SAVE_GRACE_MS);
  });

  app.on("before-quit", () => {
    quitting = true;
    stopBackend();
  });
}
