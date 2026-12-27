/** Rows loaded at a time in every list. */
export const PAGE_SIZE = 30;

/** Marks where the last page ended. */
export interface Cursor {
  createdAt: string;
  id: string;
}

export interface Page<T, C = Cursor> {
  items: T[];
  /** null when there is nothing more to load. */
  next: C | null;
}

/** The same for a list by name instead of by date. */
export interface NameCursor {
  name: string;
  id: string;
}

/**
 * Keeps rows older than the cursor, newest first. Going by position ("rows 31 to 60")
 * would repeat a row each time someone posts while the list is open.
 */
export function olderThan({ createdAt, id }: Cursor, column = "created_at"): string {
  return `${column}.lt."${createdAt}",and(${column}.eq."${createdAt}",id.lt."${id}")`;
}

/** Ask for PAGE_SIZE + 1 rows: the extra one only says whether there is more. */
export function toPage<Row extends { id: string; created_at: string }, T>(
  rows: Row[],
  map: (row: Row) => T,
): Page<T> {
  const shown = rows.slice(0, PAGE_SIZE);
  const last = shown.at(-1);
  return {
    items: shown.map(map),
    next: rows.length > PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

/** Keeps rows that come after the cursor, by name. A name can have quotes of its own. */
export function afterName({ name, id }: NameCursor, column = "name"): string {
  const quoted = `"${name.replace(/["\\]/g, "\\$&")}"`;
  return `${column}.gt.${quoted},and(${column}.eq.${quoted},id.gt."${id}")`;
}

export function toNamePage<Row extends NameCursor, T>(rows: Row[], map: (row: Row) => T): Page<T, NameCursor> {
  const shown = rows.slice(0, PAGE_SIZE);
  const last = shown.at(-1);
  return { items: shown.map(map), next: rows.length > PAGE_SIZE && last ? { name: last.name, id: last.id } : null };
}

const newestFirst = (a: Cursor, b: Cursor) =>
  a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1;

/**
 * One page out of several lists. Each list gives its newest ones, so together they hold the
 * newest of all. What doesn't fit is asked for again by the next page.
 */
export function mergePages<T extends Cursor>(pages: Page<T>[]): Page<T> {
  const all = pages.flatMap((page) => page.items).sort(newestFirst);
  const items = all.slice(0, PAGE_SIZE);
  const last = items.at(-1);
  const hasMore = all.length > items.length || pages.some((page) => page.next);
  return { items, next: hasMore && last ? { createdAt: last.createdAt, id: last.id } : null };
}
