import dayjs from "dayjs";
import type { Medicine } from "@/features/catalog/api";
import { newId } from "@/shared/utils/new-id";
import type { RxRfqRecord } from "./api";
import type { RxRfqVisibilityRuleType, RxRfqVisibilityScope } from "./types/rxrfqs.types";

export interface DraftItem {
  id: string;
  medicineId: string;
  name: string;
  /** Empty until someone types it. */
  quantity: number | null;
  unit: string;
  allowsAlternatives: boolean;
  note: string;
}

export interface DraftRule {
  id: string;
  type: RxRfqVisibilityRuleType;
  /** The region, the kind of facility, or the name of the one facility. */
  value: string;
  facilityId: string | null;
}

/** An RxRFQ while it is being written. */
export interface Draft {
  id: string;
  facilityId: string | null;
  title: string;
  categories: string[];
  deadline: Date;
  deliveryDate: Date;
  minShelfLifeMonths: number;
  isShelfLifeStrict: boolean;
  currency: string;
  incoterms: string;
  terms: string;
  note: string;
  scope: RxRfqVisibilityScope;
  rules: DraftRule[];
  items: DraftItem[];
}

export const LONGEST_REQUEST_TITLE = 150;

const at5pm = (days: number, now: Date) => dayjs(now).add(days, "day").hour(17).minute(0).second(0).millisecond(0).toDate();

/** Quotes in a week and delivery two weeks later. The facility is filled in when there is only one. */
export function newDraft(facilities: { id: string }[], now = new Date()): Draft {
  return {
    id: newId(),
    facilityId: facilities.length === 1 ? facilities[0].id : null,
    title: "",
    categories: [],
    deadline: at5pm(7, now),
    deliveryDate: at5pm(21, now),
    minShelfLifeMonths: 12,
    isShelfLifeStrict: false,
    currency: "GHS",
    incoterms: "",
    terms: "",
    note: "",
    scope: "All",
    rules: [],
    items: [],
  };
}

/** A saved draft, to go on with. */
export function draftOf(request: RxRfqRecord): Draft {
  return {
    id: request.id,
    facilityId: request.facilityId,
    // The list shortens a long title. Here it has to be all of it.
    title: request.about ?? (request.title === request.code ? "" : request.title),
    categories: request.categories,
    deadline: new Date(request.deadline),
    deliveryDate: new Date(request.deliveryDate),
    minShelfLifeMonths: request.minShelfLifeMonths,
    isShelfLifeStrict: request.isShelfLifeStrict,
    currency: request.currency,
    incoterms: request.incoterms,
    terms: request.terms,
    note: request.note,
    scope: request.scope,
    rules: request.rules.map(({ id, type, value, facilityId }) => ({ id, type, value, facilityId })),
    items: request.items.map((item) => ({
      id: item.id,
      medicineId: item.medicineId,
      name: item.name,
      quantity: item.quantity || null,
      unit: item.unit,
      allowsAlternatives: item.allowsAlternatives,
      note: item.comment ?? "",
    })),
  };
}

export const newItem = (medicine: Medicine, id = newId()): DraftItem => ({
  id,
  medicineId: medicine.value,
  name: medicine.label,
  quantity: null,
  unit: medicine.unit,
  allowsAlternatives: false,
  note: "",
});

export type DraftField = "facility" | "title" | "categories" | "deadline" | "deliveryDate" | "items" | "rules";

export const isItemReady = (item: DraftItem) => !!item.quantity && !!item.unit.trim();

/** What has to be put right before suppliers can see it, by field. Empty when it is ready. */
export function whatIsMissing(draft: Draft, now = new Date()): Partial<Record<DraftField, string>> {
  const missing: Partial<Record<DraftField, string>> = {};
  if (!draft.title.trim()) missing.title = "Say what you need, in a few words.";
  if (!draft.facilityId) missing.facility = "Choose who is asking.";
  if (!draft.categories.length) missing.categories = "Choose at least one.";
  if (draft.deadline <= now) missing.deadline = "Choose a time that is still to come.";
  if (dayjs(draft.deliveryDate).isBefore(draft.deadline, "day")) missing.deliveryDate = "Choose a day after quotes are due.";
  const unready = draft.items.filter((item) => !isItemReady(item)).length;
  if (!draft.items.length) missing.items = "Add at least one item.";
  else if (unready) missing.items = `${unready} ${unready === 1 ? "item needs" : "items need"} a quantity and unit.`;
  if (draft.scope === "Restricted" && !draft.rules.length) missing.rules = "Choose who can see it.";
  return missing;
}

const NAMES: Record<DraftField, string> = {
  title: "a title",
  facility: "a facility",
  categories: "a category",
  deadline: "a later deadline",
  deliveryDate: "a later delivery date",
  items: "items with a quantity and unit",
  rules: "who can see it",
};

/** One line for a message, because the fields themselves may be out of view on a phone. */
export function missingInText(missing: Partial<Record<DraftField, string>>): string {
  const names = (Object.keys(NAMES) as DraftField[]).filter((field) => missing[field]).map((field) => NAMES[field]);
  const last = names.pop();
  return `Still missing: ${names.length ? `${names.join(", ")} and ` : ""}${last}.`;
}

export interface Check {
  label: string;
  state: "done" | "missing" | "note";
}

/** The list beside the form: what is ready, what isn't, and what is worth a second look. */
export function checksOf(draft: Draft, now = new Date()): Check[] {
  const missing = whatIsMissing(draft, now);
  const check = (isMissing: boolean, done: string, todo: string): Check => ({
    label: isMissing ? todo : done,
    state: isMissing ? "missing" : "done",
  });
  const days = dayjs(draft.deadline).startOf("day").diff(dayjs(now).startOf("day"), "day");
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  const strict = draft.items.filter((item) => !item.allowsAlternatives);
  return [
    check(!!(missing.title || missing.facility || missing.categories), "Title, facility and category", "Title, facility and category"),
    check(!!missing.deadline, `Quotes due ${when}`, "Quotes due in the past"),
    check(!!missing.items, "Every item has a quantity and unit", missing.items?.replace(/\.$/, "") ?? ""),
    check(!!missing.deliveryDate, "Delivery date is after the deadline", "Delivery date is before the deadline"),
    ...(draft.scope === "Restricted" ? [check(!!missing.rules, "Facilities chosen", "No facilities chosen yet")] : []),
    ...(strict.length
      ? [
          {
            label:
              strict.length === 1 ? `${strict[0].name} has no alternative` : `${strict.length} items take no alternatives`,
            state: "note",
          } as const,
        ]
      : []),
  ];
}
