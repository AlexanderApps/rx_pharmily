import { useSyncExternalStore } from "react";
import { layoutFor, type Layout } from "./breakpoints";

function subscribe(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

const getLayout = (): Layout => layoutFor(window.innerWidth);
const getServerLayout = (): Layout => "phone";

/**
 * Which layout this window gets. The server value is used only while the prepared page
 * loads; a screen opened later starts at the real size, so nothing jumps.
 */
export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, getLayout, getServerLayout);
}
