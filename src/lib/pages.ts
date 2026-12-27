/** Rows loaded at a time in every list. */
export const PAGE_SIZE = 30;

/** Marks where the last page ended. */
export interface Cursor {
  createdAt: string;
  id: string;
}

export interface Page<T> {
  items: T[];
  /** null when there is nothing more to load. */
  next: Cursor | null;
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
