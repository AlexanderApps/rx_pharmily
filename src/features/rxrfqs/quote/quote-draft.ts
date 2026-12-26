import dayjs from "dayjs";
import { newId } from "@/shared/utils/new-id";
import { parseAmount } from "@/shared/utils/format";
import type { RxRfqItemLine, RxRfqRecord } from "../api";
import type { RxRfqAdditionalCostType } from "../types/rxrfqs.types";
import { itemKey, type PriceSuggestion } from "../utils/suggest-price-lines";

/** What was taken from the price list, kept with the quote as a record of what was offered. */
export interface Picked {
  code: string | null;
  name: string;
  unitsPerPack: number | null;
  confidence: number;
  /** What to check about the unit it is priced in, until someone types a price. */
  unitNote: string | null;
}

export interface QuoteLine {
  id: string;
  itemId: string;
  /** What the supplier offers, in their own words. */
  offer: string;
  quantity: number | null;
  /** As it was typed, so "38." can become "38.50". */
  price: string;
  isAlternative: boolean;
  isSkipped: boolean;
  note: string;
  picked: Picked | null;
  /** Filled in from the price list, and not changed since. */
  isAuto: boolean;
}

export interface QuoteCost {
  id: string;
  type: RxRfqAdditionalCostType;
  label: string;
  amount: number;
  isRequired: boolean;
}

export interface QuoteDraft {
  /** The quote's own id from the start, so sending again never makes a second one. */
  id: string;
  requestId: string;
  facilityId: string | null;
  /** Whose price list was already used to fill in the lines. */
  filledFor: string | null;
  lines: QuoteLine[];
  costs: QuoteCost[];
  /** ISO, because a draft is kept as text. */
  deliveryDate: string;
  validUntil: string;
  payment: string;
  incoterms: string;
  note: string;
  /** Sending stopped halfway: the quote is there, and its items may not be. */
  isPartlySent: boolean;
}

export const COST_WORDS: Record<RxRfqAdditionalCostType, string> = {
  delivery: "Delivery",
  handling: "Handling",
  insurance: "Insurance",
  tax: "Tax",
  other: "Other",
};

export const PAYMENTS = ["On delivery", "Before delivery", "Within 7 days", "Within 14 days", "Within 30 days", "Within 60 days"];

const emptyLine = (item: Pick<RxRfqItemLine, "id" | "quantity">): QuoteLine => ({
  id: newId(),
  itemId: item.id,
  offer: "",
  quantity: item.quantity,
  price: "",
  isAlternative: false,
  isSkipped: false,
  note: "",
  picked: null,
  isAuto: false,
});

const endOfDay = (date: string | Date, days = 0) => dayjs(date).add(days, "day").hour(23).minute(59).second(0).millisecond(0);

/** Delivery when they asked for it, and prices that hold for two weeks after the deadline. */
export function newQuote(request: RxRfqRecord, facilityIds: string[], now = new Date()): QuoteDraft {
  return {
    id: newId(),
    requestId: request.id,
    facilityId: facilityIds.length === 1 ? facilityIds[0] : null,
    filledFor: null,
    lines: request.items.map(emptyLine),
    costs: [],
    deliveryDate: (new Date(request.deliveryDate) > now ? dayjs(request.deliveryDate) : endOfDay(now, 7)).toISOString(),
    validUntil: endOfDay(request.deadline, 14).toISOString(),
    payment: "",
    incoterms: request.incoterms,
    note: "",
    isPartlySent: false,
  };
}

const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const priceOf = (line: QuoteLine): number => parseAmount(line.price) ?? 0;
export const totalOf = (line: QuoteLine): number => round((line.quantity ?? 0) * priceOf(line));

export type LineState = "priced" | "left" | "skipped";

export const stateOf = (line: QuoteLine): LineState =>
  line.isSkipped ? "skipped" : line.quantity && priceOf(line) > 0 ? "priced" : "left";

export interface QuoteTotals {
  priced: number;
  left: number;
  items: number;
  required: number;
  optional: number;
  grand: number;
}

export function totalsOf({ lines, costs }: Pick<QuoteDraft, "lines" | "costs">): QuoteTotals {
  const priced = lines.filter((line) => stateOf(line) === "priced");
  const sum = (values: number[]) => round(values.reduce((total, value) => total + value, 0));
  const items = sum(priced.map(totalOf));
  const required = sum(costs.filter((cost) => cost.isRequired).map((cost) => cost.amount));
  const optional = sum(costs.filter((cost) => !cost.isRequired).map((cost) => cost.amount));
  return {
    priced: priced.length,
    left: lines.filter((line) => stateOf(line) === "left").length,
    items,
    required,
    optional,
    grand: sum([items, required, optional]),
  };
}

/** A price as someone would type it: "38.00". */
export const priceText = (rate: number) => rate.toFixed(2);

/** Takes a line of the price list: its price for the unit they asked for, and what it is. */
export function pick(line: QuoteLine, suggestion: PriceSuggestion): QuoteLine {
  return {
    ...line,
    offer: suggestion.line.product,
    price: priceText(suggestion.ratePerRfqUnit),
    isAlternative: suggestion.alternative,
    isSkipped: false,
    picked: {
      code: suggestion.line.itemCode ?? null,
      name: suggestion.line.product,
      unitsPerPack: suggestion.unitsPerPack ?? null,
      confidence: Math.round(suggestion.confidence),
      unitNote: suggestion.unitNote ?? null,
    },
    isAuto: false,
  };
}

/** A price typed by hand was thought about, so there is nothing left to check. */
export const typePrice = (line: QuoteLine, price: string): QuoteLine => ({
  ...line,
  price,
  picked: line.picked && { ...line.picked, unitNote: null },
  isSkipped: false,
  isAuto: false,
});

const SURE = 80;

/**
 * The one line that can be filled in without asking: the same medicine in a unit that fits,
 * and nothing else as likely. Anything less is offered, never filled in.
 */
export function sureOne(suggestions: PriceSuggestion[]): PriceSuggestion | null {
  const sure = suggestions.filter((one) => one.confidence >= SURE && !one.alternative);
  const best = sure.find((one) => one.remembered) ?? (sure.length === 1 ? sure[0] : null);
  if (!best) return null;
  // A conversion that worked says so with the number in a pack. Any other remark is a doubt.
  return best.unitNote && !best.unitsPerPack ? null : best;
}

/** Fills in what the price list is sure of. What someone typed or skipped stays. */
export function fillIn(draft: QuoteDraft, suggestionsOf: (itemId: string) => PriceSuggestion[]): QuoteDraft {
  return {
    ...draft,
    filledFor: draft.facilityId,
    lines: draft.lines.map((line) => {
      if (line.isSkipped || line.offer || line.price) return line;
      const best = sureOne(suggestionsOf(line.itemId));
      return best ? { ...pick(line, best), isAuto: true } : line;
    }),
  };
}

/** Another facility has other prices, so what came from the list goes. What was typed stays. */
export function changeFacility(draft: QuoteDraft, facilityId: string): QuoteDraft {
  return {
    ...draft,
    facilityId,
    filledFor: null,
    lines: draft.lines.map((line) =>
      line.picked ? { ...line, offer: "", price: "", picked: null, isAuto: false, isAlternative: false } : line,
    ),
  };
}

/** Keeps a draft in step with its request, should that have changed since. */
export function matchRequest(draft: QuoteDraft, request: RxRfqRecord): QuoteDraft {
  const isSame =
    draft.lines.length === request.items.length && request.items.every((item) => draft.lines.some((line) => line.itemId === item.id));
  if (isSame) return draft;
  return {
    ...draft,
    filledFor: null,
    lines: request.items.map((item) => draft.lines.find((line) => line.itemId === item.id) ?? emptyLine(item)),
  };
}

/** Whoever asked has to know what they would get instead. */
export const needsName = (line: QuoteLine) => line.isAlternative && !line.offer.trim() && stateOf(line) === "priced";

export type QuoteField = "facility" | "items" | "alternative" | "deliveryDate" | "validUntil" | "payment";

export function whatIsMissing(draft: QuoteDraft, deadline: string, now = new Date()): Partial<Record<QuoteField, string>> {
  const missing: Partial<Record<QuoteField, string>> = {};
  if (!draft.facilityId) missing.facility = "Choose who is offering.";
  if (!totalsOf(draft).priced) missing.items = "Price at least one item.";
  if (draft.lines.some(needsName)) missing.alternative = "Say what you offer as the alternative.";
  if (dayjs(draft.deliveryDate).isBefore(now, "day")) missing.deliveryDate = "Choose a day that is still to come.";
  if (dayjs(draft.validUntil).isBefore(deadline, "day")) missing.validUntil = "Choose a day after the deadline.";
  if (!draft.payment) missing.payment = "Say when you want to be paid.";
  return missing;
}

/** What ranks first the next time this medicine is quoted. */
export const choicesOf = (draft: QuoteDraft, items: RxRfqItemLine[]) =>
  draft.lines.flatMap((line) => {
    const medicineId = items.find((item) => item.id === line.itemId)?.medicineId;
    if (!line.picked || !medicineId || stateOf(line) !== "priced") return [];
    const key = itemKey({ id: "", rate: 0, product: line.picked.name, itemCode: line.picked.code ?? undefined });
    return { product_id: medicineId, item_key: key };
  });
