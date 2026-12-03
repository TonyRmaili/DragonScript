import { create } from "zustand";
import { api } from "../utils/api";
import useCharStore from "./CharStore";
import { flushNoteSaves } from "../pages/Campaigns/notes/notesApi";

/* Who is using the app (backend: app/profiles.py, routers/profiles.py).

   There are no logins: a profile is just a name, and the server keeps
   which one is in use. A brand-new app has none, and Layout shows "make a
   profile" instead of the pages until there is one.

     userData     /me: { id, name, selected_campaign,
                  characters: [{ id, name, active }] }. Fetched at start-up
                  (Layout) and after anything that changes the character list.
     userStatus   "idle" | "loading" | "ready" | "none" (no profile yet) | "error"
     profiles     [{ id, name }], for Settings → Profiles
     active       the name of the profile in use

   Switching, renaming the one in use or deleting it reloads the page, so
   nothing of the old profile stays on screen or in a store. Anything still
   waiting to be saved is saved first. */

// The page starts again, as the new profile.
const startAgain = () => window.location.reload();

// Save what's waiting (a character change, a note typed a moment ago).
const saveWaiting = async () => {
  await useCharStore.getState().flushSaves();
  await flushNoteSaves();
};

const useProfileStore = create((set, get) => ({
  userData: null,
  userStatus: "idle",
  profiles: [],
  active: null,

  /* ── the profile in use ── */

  fetchUser: async () => {
    // Only the first time shows "loading": a refresh keeps the page up.
    if (get().userStatus !== "ready") set({ userStatus: "loading" });
    try {
      const userData = await api.get("/me");
      set({ userData, userStatus: "ready" });
      return userData;
    } catch (e) {
      if (e.status === 409) set({ userData: null, userStatus: "none" });
      else {
        console.error("Couldn't load the profile:", e.message);
        set({ userStatus: "error" });
      }
      return null;
    }
  },

  // The campaign the server remembers as last opened (Campaigns page).
  // Only updates the copy in memory; the server is told by CampaignStore.
  setSelectedCampaign: (name) =>
    set((s) => (s.userData ? { userData: { ...s.userData, selected_campaign: name || null } } : {})),

  /* ── all profiles (Settings) ── */

  fetchProfiles: async () => {
    try {
      const { active, profiles } = await api.get("/profiles");
      set({ active, profiles });
    } catch (e) {
      console.error("Couldn't load the profiles:", e.message);
    }
  },

  // Each of these answers { ok: true } or { ok: false, message }.

  // A new profile becomes the one in use.
  createProfile: async (name) => {
    const first = get().userStatus === "none";
    try {
      if (!first) await saveWaiting();
      await api.post("/profiles", { name });
    } catch (e) {
      return { ok: false, message: e.message };
    }
    if (!first) startAgain();
    else await Promise.all([get().fetchUser(), get().fetchProfiles()]);
    return { ok: true };
  },

  switchProfile: async (name) => {
    try {
      await saveWaiting();
      await api.put("/profiles/active", { name });
    } catch (e) {
      return { ok: false, message: e.message };
    }
    startAgain();
    return { ok: true };
  },

  renameProfile: async (name, newName) => {
    const inUse = name === get().active;
    try {
      if (inUse) await saveWaiting();
      await api.put(`/profiles/${encodeURIComponent(name)}`, { name: newName });
    } catch (e) {
      return { ok: false, message: e.message };
    }
    // The name is in the profile's folder and in what the page has loaded.
    if (inUse) startAgain();
    else await get().fetchProfiles();
    return { ok: true };
  },

  // The profile and everything in it: characters, campaigns, chats, homebrew.
  deleteProfile: async (name) => {
    const inUse = name === get().active;
    try {
      await api.del(`/profiles/${encodeURIComponent(name)}`);
    } catch (e) {
      return { ok: false, message: e.message };
    }
    if (inUse) startAgain();
    else await get().fetchProfiles();
    return { ok: true };
  },
}));

export default useProfileStore;
