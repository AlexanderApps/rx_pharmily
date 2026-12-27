import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

const wish = Platform.OS === "web" && typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : null;

function watch(onChange: () => void) {
  wish?.addEventListener("change", onChange);
  return () => wish?.removeEventListener("change", onChange);
}

/** Web only. True for someone who asked their computer for less movement: nothing may move by itself. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    watch,
    () => !!wish?.matches,
    () => false,
  );
}
