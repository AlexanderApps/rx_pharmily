/** One product of a pasted price list. */
export interface PastedPrice {
  product: string;
  rate: number;
  unit: string | null;
}

export interface PastedPrices {
  items: PastedPrice[];
  /** The names of the lines without a price that can be used. They are left out. */
  withoutPrice: string[];
}

/** More than this is something else than a price list. */
export const MOST_PRICES = 5000;
/** What the database has room for. */
const HIGHEST = 9_999_999_999;

const NAME = /^(product|products|item|items|item name|medicine|medicines|drug|drugs|name|description)( name)?$/i;
const PRICE = /^(unit |selling |sales )?(rate|price|prices|cost|amount)\b/i;
const UNIT = /^(unit|units|uom|pack|pack size|per)$/i;

/** "38.50", "1,250", "GHS 38.50" and "GH₵38.50". Null for anything else, and for nothing or less. */
export function toPrice(text: string): number | null {
  const plain = text.replace(/^\s*(?:ghs|gh₵|gh¢|₵|¢|\$|usd|eur|€|£|gbp)\s*/i, "").replace(/\s*(?:ghs|cedis)\s*$/i, "").trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(plain)) return null;
  const price = Math.round(Number(plain.replace(/,/g, "")) * 100) / 100;
  return price > 0 && price <= HIGHEST ? price : null;
}

/** The cells of one line. Text in quotes may have the separator in it. */
export function cellsOf(line: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let isQuoted = false;
  for (let at = 0; at < line.length; at++) {
    const letter = line[at];
    if (isQuoted) {
      if (letter !== '"') cell += letter;
      else if (line[at + 1] === '"') {
        cell += '"';
        at++;
      } else isQuoted = false;
    } else if (letter === '"' && !cell.trim()) {
      cell = "";
      isQuoted = true;
    } else if (letter === separator) {
      cells.push(cell.trim());
      cell = "";
    } else cell += letter;
  }
  return [...cells, cell.trim()];
}

interface Columns {
  count: number;
  name: number;
  price: number;
  unit: number;
}

function headingOf(cells: string[]): Columns | null {
  const price = cells.findIndex((cell) => PRICE.test(cell));
  const name = cells.findIndex((cell) => NAME.test(cell));
  if (price < 0 || name < 0) return null;
  return { count: cells.length, name, price, unit: cells.findIndex((cell, at) => at !== price && UNIT.test(cell)) };
}

/**
 * Reads what comes out of Excel, which puts tabs between the cells, and CSV with commas or
 * semicolons. The first line may name the columns. Without that it is name, price, unit, and
 * then a name with a comma in it is put together again.
 */
export function readPrices(text: string): PastedPrices {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const separator = lines.some((line) => line.includes("\t")) ? "\t" : lines.length && lines.every((line) => line.includes(";")) ? ";" : ",";
  const rows = lines.map((line) => cellsOf(line, separator));
  const columns = rows.length ? headingOf(rows[0]) : null;

  const items: PastedPrice[] = [];
  const withoutPrice: string[] = [];
  for (const cells of columns ? rows.slice(1) : rows) {
    if (!cells.some(Boolean)) continue;
    if (columns && cells.length <= columns.count) {
      const product = cells[columns.name] ?? "";
      const rate = toPrice(cells[columns.price] ?? "");
      if (product && rate) items.push({ product, rate, unit: cells[columns.unit] || null });
      else withoutPrice.push(product || cells.filter(Boolean).join(", "));
      continue;
    }
    const priceAt = cells.findIndex((cell, at) => at > 0 && toPrice(cell) !== null);
    const product = (priceAt < 0 ? cells.slice(0, 1) : cells.slice(0, priceAt)).filter(Boolean).join(", ");
    const rate = priceAt < 0 ? null : toPrice(cells[priceAt]);
    if (product && rate) items.push({ product, rate, unit: cells.slice(priceAt + 1).find(Boolean) ?? null });
    else withoutPrice.push(product || cells.filter(Boolean).join(", "));
  }
  return { items, withoutPrice };
}
