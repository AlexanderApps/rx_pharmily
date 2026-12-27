import { plainName } from "@/shared/utils/search-text";

/** One price in one of the facility's lists. */
export interface FoundPrice {
  listId: string;
  product: string;
  unit: string | null;
  rate: number;
  currency: string;
}

/** One medicine, with its price in each list that has it. */
export interface PriceRow {
  key: string;
  product: string;
  unit: string;
  currency: string;
  /** By the list's id. */
  prices: Record<string, number>;
  /** The lowest, when there is more than one price and they differ. */
  lowest: number | null;
}

/**
 * Puts the same medicine from several lists in one row. It has to have the same name, unit
 * and currency: a box beside a strip, or dollars beside cedis, would make the wrong one look
 * cheap. Names that start with what was searched for come first.
 */
export function comparePrices(found: FoundPrice[], search: string): PriceRow[] {
  const rows = new Map<string, PriceRow>();
  for (const { listId, product, unit, rate, currency } of found) {
    const key = [plainName(product), plainName(unit ?? ""), currency].join("|");
    const row = rows.get(key) ?? { key, product, unit: unit ?? "", currency, prices: {}, lowest: null };
    // A list can have it twice. The one that costs less counts.
    row.prices[listId] = Math.min(rate, row.prices[listId] ?? Infinity);
    rows.set(key, row);
  }
  const start = plainName(search);
  const isLater = ({ product }: PriceRow) => Number(!plainName(product).startsWith(start));
  return [...rows.values()]
    .map((row) => {
      const prices = Object.values(row.prices);
      const lowest = Math.min(...prices);
      return { ...row, lowest: prices.some((price) => price > lowest) ? lowest : null };
    })
    .sort((a, b) => isLater(a) - isLater(b) || a.product.localeCompare(b.product) || a.unit.localeCompare(b.unit));
}
