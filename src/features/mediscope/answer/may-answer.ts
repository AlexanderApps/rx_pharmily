import { can, type Me } from "@/features/auth/me";
import type { SearchRecord } from "../api";

/** Why this person can't answer a search, or undefined when they can. */
export function whyNotAnswer(me: Me, search: SearchRecord): string | undefined {
  if (search.isRemoved) return "This search was taken down";
  if (search.status !== "published") return "This search is closed";
  if (!can(me, "mediscope.respond")) return "Only verified pharmacists can answer";
  if (!me.facilities.length) return "Join a facility first, to answer for it";
  return undefined;
}
