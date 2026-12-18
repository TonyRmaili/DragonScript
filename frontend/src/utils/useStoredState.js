import { useCallback, useEffect, useState } from "react";

/* useState that is remembered in this browser (localStorage) under `key`:
   the Catalogues page's open tab and each catalogue's filters, a
   character's spellbook filters ("sheet.spellbook.<character id>.…"). A
   value that can't be read (or storage that can't be used) falls back to
   `initial`. When `key` changes (the same panel showing another
   character), the value is the one remembered under the new key. */
const read = (key, initial) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? initial : JSON.parse(raw);
  } catch {
    return initial;
  }
};

export default function useStoredState(key, initial) {
  const [stored, setStored] = useState(() => ({ key, value: read(key, initial) }));
  // Another key now: take what's remembered under it (React's "adjust state while rendering").
  if (stored.key !== key) setStored({ key, value: read(key, initial) });
  const value = stored.key === key ? stored.value : read(key, initial);

  useEffect(() => {
    try {
      window.localStorage.setItem(stored.key, JSON.stringify(stored.value));
    } catch {
      /* private mode or full: just not remembered */
    }
  }, [stored]);

  const setValue = useCallback(
    (next) => setStored((s) => ({ key: s.key, value: typeof next === "function" ? next(s.value) : next })),
    []
  );
  return [value, setValue];
}
