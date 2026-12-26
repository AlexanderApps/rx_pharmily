import type { RxRfqItemLine, RxRfqRecord } from "../api";
import type { RxRfqResponseStatusType } from "../types/rxrfqs.types";
import type { QuotedItem, QuoteRecord } from "./api";

export interface Offer {
  quote: QuoteRecord;
  /** Null when this supplier doesn't offer the item. */
  item: QuotedItem | null;
  /** What makes the price hard to compare: an alternative, or fewer than asked. */
  remark: string | null;
  isLowest: boolean;
}

export interface ItemRow {
  asked: RxRfqItemLine;
  offers: Offer[];
}

export interface Comparison {
  /** Full quotes first, then by total. */
  quotes: QuoteRecord[];
  rows: ItemRow[];
  /** The lowest total among the quotes for everything, when there is something to compare it with. */
  lowestFullId: string | null;
}

const offerOf = (quote: QuoteRecord, asked: RxRfqItemLine) =>
  quote.items.find((item) => item.requestItemId === asked.id) ?? null;

/** Everything they asked for, in the numbers they asked for. */
export const isFull = (quote: QuoteRecord, items: RxRfqItemLine[]): boolean =>
  items.every((asked) => (offerOf(quote, asked)?.quantity ?? 0) >= asked.quantity);

/** What a quote leaves out, in a few words. Null for a full one. */
export function gapOf(quote: QuoteRecord, items: RxRfqItemLine[]): string | null {
  const offered = items.filter((asked) => offerOf(quote, asked)).length;
  if (offered < items.length) return `${offered} of ${items.length} items`;
  return isFull(quote, items) ? null : "Not all quantities";
}

function remarkOn(item: QuotedItem | null, asked: RxRfqItemLine): string | null {
  if (!item) return null;
  return (
    [item.isAlternative ? "Alternative" : null, item.quantity < asked.quantity ? `only ${item.quantity}` : null]
      .filter(Boolean)
      .join(", ") || null
  );
}

export function compareQuotes(items: RxRfqItemLine[], all: QuoteRecord[]): Comparison {
  const quotes = [...all].sort(
    (a, b) => Number(isFull(b, items)) - Number(isFull(a, items)) || a.total - b.total,
  );
  const rows = items.map((asked): ItemRow => {
    const offers = quotes.map((quote) => {
      const item = offerOf(quote, asked);
      return { quote, item, remark: remarkOn(item, asked) };
    });
    // Only the very thing they asked for counts. Another product at a lower price isn't cheaper.
    const rates = offers.flatMap(({ item, remark }) => (item && !remark ? [item.rate] : []));
    const lowest = rates.length > 1 ? Math.min(...rates) : null;
    return {
      asked,
      offers: offers.map((offer) => ({ ...offer, isLowest: !offer.remark && offer.item?.rate === lowest })),
    };
  });
  const full = quotes.filter((quote) => isFull(quote, items));
  return { quotes, rows, lowestFullId: quotes.length > 1 && full.length ? full[0].id : null };
}

/** The sum of one kind of cost, or of all the others. */
export const costOf = (quote: QuoteRecord, which: "delivery" | "other"): number =>
  quote.costs.reduce((sum, cost) => ((cost.type === "delivery") === (which === "delivery") ? sum + cost.amount : sum), 0);

/**
 * What became of a quote. The request says who won, also for awards of the previous app,
 * which never wrote it on the quotes.
 */
export function outcomeOf(
  quote: Pick<QuoteRecord, "id" | "status">,
  request: Pick<RxRfqRecord, "status" | "awardedQuoteId"> | null | undefined,
): RxRfqResponseStatusType {
  if (request?.status !== "awarded" || !request.awardedQuoteId) return quote.status;
  return request.awardedQuoteId === quote.id ? "accepted" : "rejected";
}

/** A quote can win until the request is awarded or cancelled, also before its deadline. */
export const canAward = (request: Pick<RxRfqRecord, "status" | "isRemoved">): boolean =>
  !request.isRemoved && ["published", "expired", "closed"].includes(request.status);
