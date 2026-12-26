import type { Layout } from "./breakpoints";

/** The installed app always uses the phone layout. */
export function useLayout(): Layout {
  return "phone";
}
