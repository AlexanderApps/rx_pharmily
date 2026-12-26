import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False while a web page is still the copy prepared at build time, then true. For content
 * that depends on the moment or the device, which that copy can't know. Always true in
 * the installed app.
 */
export function useIsLive(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
