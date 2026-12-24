import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

export type ListView = "table" | "cards";

// SSR-safe: localStorage is only touched in effects / handlers on web, and
// every access is try/catch guarded (private mode, blocked storage, etc.).
function readStored(storageKey: string): ListView | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(storageKey);
    return value === "table" || value === "cards" ? value : null;
  } catch {
    return null;
  }
}

function writeStored(storageKey: string, view: ListView) {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, view);
  } catch {
    // Persistence is best-effort.
  }
}

/**
 * Table/Cards choice for a web list screen, persisted under `storageKey`
 * (e.g. "rxpharmily:mediscope-view"). Defaults to "table".
 */
export function useListViewPreference(storageKey: string): [ListView, (view: ListView) => void] {
  const [view, setViewState] = useState<ListView>("table");

  // Read after mount so the first client render matches the server render.
  useEffect(() => {
    const stored = readStored(storageKey);
    if (stored) setViewState(stored);
  }, [storageKey]);

  const setView = useCallback(
    (next: ListView) => {
      setViewState(next);
      writeStored(storageKey, next);
    },
    [storageKey],
  );

  return [view, setView];
}
