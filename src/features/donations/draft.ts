import type { AudienceRule, AudienceScope } from "@/features/audience/audience";
import { formatExpiry, parseExpiry, shelfLeft } from "@/shared/utils/expiry";
import { newId } from "@/shared/utils/new-id";
import type { Donation } from "./api";

export interface DraftItem {
  id: string;
  product: string;
  isCustomProduct: boolean;
  /** Empty until someone types it. */
  quantity: number | null;
  unit: string;
  batch: string;
  /** As it is typed: "Mar 2027". */
  expiresText: string;
  /** The same as a date, or null while it isn't one. */
  expires: string | null;
  isChecked: boolean;
}

/** A donation while it is being written. */
export interface Draft {
  id: string;
  facilityId: string | null;
  categories: string[];
  note: string;
  terms: string;
  scope: AudienceScope;
  rules: AudienceRule[];
  items: DraftItem[];
}

export const newDraft = (facilities: { id: string }[]): Draft => ({
  id: newId(),
  facilityId: facilities.length === 1 ? facilities[0].id : null,
  categories: [],
  note: "",
  terms: "",
  scope: "All",
  rules: [],
  items: [],
});

export const newItem = (product: string, unit = "", isCustomProduct = false, id = newId()): DraftItem => ({
  id,
  product,
  isCustomProduct,
  quantity: null,
  unit,
  batch: "",
  expiresText: "",
  expires: null,
  isChecked: true,
});

export const withExpiry = (text: string) => ({ expiresText: text, expires: parseExpiry(text) });

/** One that is posted, to change it. What was given away or taken back is no longer part of it. */
export const draftOf = (donation: Donation): Draft => ({
  id: donation.id,
  facilityId: donation.facilityId,
  categories: donation.categories,
  note: donation.note,
  terms: donation.terms,
  scope: donation.scope,
  rules: donation.rules,
  items: donation.items
    .filter((item) => item.isActive && item.quantity > 0)
    .map((item) => ({
      id: item.id,
      product: item.product,
      isCustomProduct: item.isCustomProduct,
      quantity: item.quantity,
      unit: item.unit ?? "",
      batch: item.batch ?? "",
      expiresText: formatExpiry(item.expires),
      expires: item.expires,
      isChecked: item.isChecked,
    })),
});

/** What is wrong with one item, or undefined when it is ready. */
export function itemProblem(item: DraftItem, now = new Date()): string | undefined {
  if (!item.quantity || !item.unit.trim()) return "Needs a quantity and unit";
  if (!item.expires) return "Needs an expiry date, such as Mar 2027";
  return shelfLeft(item.expires, now).isOver ? "Has expired" : undefined;
}

export type DraftField = "facility" | "categories" | "items" | "rules";
export type Missing = Partial<Record<DraftField, string>>;

/** What has to be put right before others can see it. Empty when it is ready. */
export function whatIsMissing(draft: Draft, now = new Date()): Missing {
  const missing: Missing = {};
  const wrong = draft.items.flatMap((item) => {
    const problem = itemProblem(item, now);
    return problem ? [{ item, problem }] : [];
  });
  if (!draft.items.length) missing.items = "Add at least one item.";
  else if (wrong.length === 1) missing.items = `${wrong[0].item.product} ${wrong[0].problem[0].toLowerCase()}${wrong[0].problem.slice(1)}.`;
  else if (wrong.length) missing.items = `${wrong.length} items need a quantity, a unit and an expiry date to come.`;
  if (!draft.facilityId) missing.facility = "Choose who is giving it.";
  if (!draft.categories.length) missing.categories = "Choose at least one.";
  if (draft.scope === "Restricted" && !draft.rules.length) missing.rules = "Choose who can see it.";
  return missing;
}

export interface Check {
  label: string;
  state: "done" | "missing" | "note";
}

export function checksOf(draft: Draft, now = new Date()): Check[] {
  const missing = whatIsMissing(draft, now);
  const soon = draft.items.filter((item) => item.expires && ["red", "amber"].includes(shelfLeft(item.expires, now).tone));
  return [
    { label: "Facility and category", state: missing.facility || missing.categories ? "missing" : "done" },
    { label: "Every item has a quantity and expiry date", state: missing.items ? "missing" : "done" },
    ...(draft.scope === "Restricted"
      ? [
          {
            label: missing.rules ? "No facilities chosen yet" : "Facilities chosen",
            state: missing.rules ? "missing" : "done",
          } as const,
        ]
      : []),
    ...(soon.length
      ? [
          {
            label:
              soon.length === 1
                ? `${soon[0].product}: ${shelfLeft(soon[0].expires ?? "", now).label.toLowerCase()}`
                : `${soon.length} items expire within 6 months`,
            state: "note",
          } as const,
        ]
      : []),
  ];
}

