import { create } from "zustand";
import { API_BASE as SERVER } from "../utils/api";
const API_BASE = `${SERVER}/catalogue`;

/* ═══════════════════════════════════════════════════════════════════
   Catalogue store.

   catalogueSlice() makes the same five things for any catalogue:
     <list>            the entries: the shipped ones, then the user's own
                       library entries (marked `_mine: true`)
     loading<List>     true while it loads
     <list>Error       the last load / save / delete error
     saving<One>       true while a create or update is on its way
     load<List>()      GET    /catalogue/<path>
     create<One>(rec)  POST   /catalogue/<path>          → the saved record
     update<One>(id, rec) PUT /catalogue/<path>/<id>     → the saved record
     delete<One>(id)   DELETE /catalogue/<path>/<id>

   The GET answer is the same for every catalogue:
     { original: [...], library: [...] }
   The library is shared by every profile on this computer
   (backend: routers/catalogues.py). `_mine` only lives here: it's taken
   off again before anything is sent.

   Also: librarySources / loadLibrarySources(), the sources used in the
   library (the Source field's suggestions).

   Every catalogue uses it: backgrounds, feats, races, optional features,
   items, monsters, spells, classes and subclasses (two catalogues: a
   subclass never changes its class), and the text-only rules, lore and
   toolkit (pages/Catalogues/Reference).
   ═══════════════════════════════════════════════════════════════════ */

const jsonHeaders = (json = false) => {
  return json ? { "Content-Type": "application/json" } : {};
};

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API_BASE}/${path}`, {
    method,
    headers: jsonHeaders(body !== undefined),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return res.status === 204 ? null : res.json();
}

// The user's own entries, marked as theirs.
const mine = (list) => (Array.isArray(list) ? list : []).map((e) => ({ ...e, _mine: true }));
// What goes to the server: no marks (_mine here, _from_srd from the
// backend's shipped entries) and nothing of the old public/private.
const outgoing = (record) => {
  const { _mine, _from_srd, visibility, created_by, ...rest } = record || {};
  return rest;
};

// list: "backgrounds" · one: "Background" · path: the URL part (default = list)
function catalogueSlice(set, { list, one, path = list }, refreshSources) {
  const List = list[0].toUpperCase() + list.slice(1);
  const loading = `loading${List}`;
  const error = `${list}Error`;
  const saving = `saving${one}`;

  return {
    [list]: [],
    [loading]: false,
    [error]: null,
    [saving]: false,

    [`load${List}`]: async () => {
      set({ [loading]: true, [error]: null });
      try {
        const data = await request(path);
        set({
          [list]: [
            ...(Array.isArray(data?.original) ? data.original : []),
            ...mine(data?.library),
          ],
        });
      } catch (e) {
        console.error(`load${List} failed:`, e);
        set({ [list]: [], [error]: e.message });
      } finally {
        set({ [loading]: false });
      }
    },

    [`create${one}`]: async (record) => {
      set({ [saving]: true, [error]: null });
      try {
        const saved = { ...(await request(path, { method: "POST", body: outgoing(record) })), _mine: true };
        set((s) => ({ [list]: [...(s[list] || []), saved] }));
        refreshSources();
        return saved;
      } catch (e) {
        console.error(`create${one} failed:`, e);
        set({ [error]: e.message });
        throw e;
      } finally {
        set({ [saving]: false });
      }
    },

    [`update${one}`]: async (id, record) => {
      set({ [saving]: true, [error]: null });
      try {
        const saved = { ...(await request(`${path}/${encodeURIComponent(id)}`, { method: "PUT", body: outgoing(record) })), _mine: true };
        set((s) => ({ [list]: (s[list] || []).map((e) => (e._mine && e.id === id ? saved : e)) }));
        refreshSources();
        return saved;
      } catch (e) {
        console.error(`update${one} failed:`, e);
        set({ [error]: e.message });
        throw e;
      } finally {
        set({ [saving]: false });
      }
    },

    [`delete${one}`]: async (id) => {
      try {
        await request(`${path}/${encodeURIComponent(id)}`, { method: "DELETE" });
        set((s) => ({ [list]: (s[list] || []).filter((e) => !(e._mine && e.id === id)) }));
        refreshSources();
      } catch (e) {
        console.error(`delete${one} failed:`, e);
        set({ [error]: e.message });
        throw e;
      }
    },
  };
}

export const useCatalogueStore = create((set, get) => {
  // After a save or a delete: the Source suggestions may have changed.
  const refreshSources = () => get().loadLibrarySources();
  const slice = (opts) => catalogueSlice(set, opts, refreshSources);
  return {
  librarySources: [],
  loadLibrarySources: async () => {
    try {
      const sources = await request("sources");
      set({ librarySources: Array.isArray(sources) ? sources : [] });
    } catch (e) {
      console.error("loadLibrarySources failed:", e);
    }
  },

  ...slice({ list: "backgrounds", one: "Background" }),
  ...slice({ list: "feats", one: "Feat" }),
  ...slice({ list: "races", one: "Race" }),
  ...slice({ list: "optionalFeatures", one: "OptionalFeature", path: "optionalfeatures" }),
  ...slice({ list: "items", one: "Item" }),
  ...slice({ list: "monsters", one: "Monster" }),
  ...slice({ list: "spells", one: "Spell" }),
  ...slice({ list: "classes", one: "Class" }),
  ...slice({ list: "subclasses", one: "Subclass" }),
  ...slice({ list: "rules", one: "Rules" }),
  ...slice({ list: "lore", one: "Lore" }),
  ...slice({ list: "toolkit", one: "Toolkit" }),
  };
});
