import type { WebKey } from "./web-props";

/** The size of a field inside a table's row. */
export const CELL_BOX = "w-full items-center web:md:!min-h-[34px] web:md:!px-2.5";

/** Goes to another cell of the table the cursor is in. A PC's keyboard only. */
export function focusCell(row: number, column: string) {
  const table = document.activeElement?.closest('[role="table"]');
  table?.querySelector<HTMLElement>(`[data-cell="${row}:${column}"]`)?.focus();
}

/** Up and down stay in the column. Enter goes down too, or to where the next row starts. */
export function stepInTable(event: WebKey, row: number, column: string, enterTo = column): boolean {
  const step = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return false;
  event.preventDefault();
  focusCell(row + step, event.key === "Enter" ? enterTo : column);
  return true;
}
