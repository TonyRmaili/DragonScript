import { create } from "zustand";
import { API_BASE } from "../utils/api";

/* ═══════════════════════════════════════════════════════════════════
   AiStore — the profile's OpenAI key and today's AI tokens (backend:
   routers/ai.py, app/api_keys.py, app/ai_usage.py).

   key   = { saved, hint: "sk-…abcd" | null }. The key itself never comes
           back from the server; only its last four characters.
   usage = { daily_limit (null = none), used, words, pictures, search,
             left, resets_in_minutes }

   "Today" is the user's own day: every refresh tells the server this
   browser's clock, and the count starts again at midnight here.
   The assistant panel, the notes' Paint and Settings refresh it after
   anything that spends tokens.
   ═══════════════════════════════════════════════════════════════════ */

const API = `${API_BASE}/ai`;

// { ok: true, …the answer } or { ok: false, message }.
async function call(url, options) {
  try {
    const res = await fetch(url, options);
    const body = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, message: typeof body?.detail === "string" ? body.detail : `server said ${res.status}` };
    return { ok: true, ...body };
  } catch {
    return { ok: false, message: "couldn't reach the server" };
  }
}
const jsonBody = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const useAiStore = create((set) => ({
  usage: null,
  error: null,
  key: null, // null until asked

  /* ── the OpenAI key ── */

  fetchKey: async () => {
    const r = await call(`${API}/key`);
    if (r.ok) set({ key: { saved: r.saved, hint: r.hint } });
    return r;
  },

  // OpenAI checks the key before it's saved. → { ok, message? }
  saveKey: async (key) => {
    const r = await call(`${API}/key`, jsonBody("PUT", { key }));
    if (r.ok) set({ key: { saved: r.saved, hint: r.hint } });
    return r;
  },

  // → { ok, message }: ok = OpenAI accepts the saved key (the server's
  // answer is { ok, message } itself).
  testKey: () => call(`${API}/key/test`, { method: "POST" }),

  removeKey: async () => {
    const r = await call(`${API}/key`, { method: "DELETE" });
    if (r.ok) set({ key: { saved: false, hint: null } });
    return r;
  },

  /* ── today's tokens ── */

  refresh: async () => {
    try {
      const res = await fetch(`${API}/usage?utc_offset=${new Date().getTimezoneOffset()}`);
      if (!res.ok) throw new Error(`server said ${res.status}`);
      set({ usage: await res.json(), error: null });
    } catch (e) {
      set({ error: "couldn't read today's tokens" });
    }
  },

  // A whole number of tokens a day, or null for no limit. → { ok, message? }
  setLimit: async (dailyLimit) => {
    try {
      const res = await fetch(`${API}/limit`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ daily_limit: dailyLimit }) });
      const body = await res.json().catch(() => null);
      if (!res.ok) return { ok: false, message: typeof body?.detail === "string" ? body.detail : "That limit couldn't be saved" };
      set({ usage: body, error: null });
      return { ok: true };
    } catch {
      return { ok: false, message: "couldn't reach the server" };
    }
  },
}));

export const tokens = (n) => Number(n || 0).toLocaleString();
// 12,340 → "12.3k", 2,500,000 → "2.5M"
export const shortTokens = (n) => {
  const v = Number(n || 0);
  if (v >= 1e6) return `${+(v / 1e6).toFixed(1)}M`;
  if (v >= 1e4) return `${Math.round(v / 1e3)}k`;
  if (v >= 1e3) return `${+(v / 1e3).toFixed(1)}k`;
  return String(v);
};
export const untilMidnight = (minutes) => {
  const h = Math.floor((minutes || 0) / 60);
  const m = (minutes || 0) % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
};
