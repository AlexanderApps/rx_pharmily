import { useSyncExternalStore } from "react";

type Scheme = "light" | "dark";

const query =
  typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

function subscribe(onChange: () => void) {
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

const getScheme = (): Scheme => (query?.matches ? "dark" : "light");
const getServerScheme = (): Scheme => "light";

/**
 * React Native Web's own hook subscribes again on every render, so when the system
 * theme changed while the app was open, some components missed it and the page showed
 * a mix of light and dark until a reload.
 *
 * The server value is only used while the statically rendered page hydrates. Screens
 * mounted later start with the real scheme, so dark mode has no white first frame.
 */
export function useColorScheme(): Scheme {
  return useSyncExternalStore(subscribe, getScheme, getServerScheme);
}
