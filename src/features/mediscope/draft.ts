import dayjs from "dayjs";
import type { AudienceRule, AudienceScope } from "@/features/audience/audience";
import { newId } from "@/shared/utils/new-id";
import type { SearchRecord } from "./api";

/** A search while it is being written. */
export interface Draft {
  id: string;
  product: string;
  /** Typed, and not one of the catalog's. */
  isCustomProduct: boolean;
  note: string;
  photoUrl: string | null;
  facilityId: string | null;
  deadline: Date;
  scope: AudienceScope;
  rules: AudienceRule[];
}

/** Open for three days, until the end of the working day. */
export const newDraft = (facilities: { id: string }[], now = new Date()): Draft => ({
  id: newId(),
  product: "",
  isCustomProduct: false,
  note: "",
  photoUrl: null,
  facilityId: facilities.length === 1 ? facilities[0].id : null,
  deadline: dayjs(now).add(3, "day").hour(18).minute(0).second(0).millisecond(0).toDate(),
  scope: "All",
  rules: [],
});

export const draftOf = (search: SearchRecord): Draft => ({
  id: search.id,
  product: search.product,
  isCustomProduct: search.isCustomProduct,
  note: search.note,
  photoUrl: search.photoUrl,
  facilityId: search.facilityId,
  deadline: new Date(search.deadline),
  scope: search.scope,
  rules: search.rules,
});

export type DraftField = "product" | "facility" | "deadline" | "rules";
export type Missing = Partial<Record<DraftField, string>>;

/** What has to be put right before others can see it. Empty when it is ready. */
export function whatIsMissing(draft: Draft, now = new Date()): Missing {
  const missing: Missing = {};
  if (!draft.product.trim()) missing.product = "Say what you are looking for.";
  if (!draft.facilityId) missing.facility = "Choose who is asking.";
  if (draft.deadline <= now) missing.deadline = "Choose a time that is still to come.";
  if (draft.scope === "Restricted" && !draft.rules.length) missing.rules = "Choose who can see it.";
  return missing;
}

export function checksOf(draft: Draft, now = new Date()): { label: string; state: "done" | "missing" }[] {
  const missing = whatIsMissing(draft, now);
  const days = dayjs(draft.deadline).startOf("day").diff(dayjs(now).startOf("day"), "day");
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  const check = (label: string, isMissing: boolean) => ({ label, state: isMissing ? "missing" : "done" }) as const;
  return [
    check("Product and facility", !!missing.product || !!missing.facility),
    check(missing.deadline ? "Closes in the past" : `Closes ${when}`, !!missing.deadline),
    ...(draft.scope === "Restricted"
      ? [check(missing.rules ? "No facilities chosen yet" : "Facilities chosen", !!missing.rules)]
      : []),
  ];
}
