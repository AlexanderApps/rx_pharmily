import { AppError } from "./app-error";
import { run } from "./run";
import { supabase } from "./supabase";

/**
 * Saves a change to one record. The database answers "nothing changed" without an error when
 * someone isn't allowed to, so an empty answer counts as a refusal. `onlyIf` also refuses
 * when the record has moved on in the meantime.
 */
export async function changeRow(
  table: string,
  label: string,
  id: string,
  values: Record<string, unknown>,
  onlyIf?: readonly string[],
): Promise<void> {
  let update = supabase.from(table).update(values).eq("id", id);
  if (onlyIf) update = update.in("status", onlyIf);
  const rows = await run<{ id: string }[]>(label, update.select("id"));
  if (!rows.length) throw new AppError("not-allowed", `${label}: no row changed`);
}

/** Adds a record whose id was made here. False when it did arrive earlier and only the answer was lost. */
export async function addRow(table: string, label: string, row: Record<string, unknown> & { id: string }): Promise<boolean> {
  try {
    await run(label, supabase.from(table).insert(row));
    return true;
  } catch (error) {
    if (error instanceof AppError && error.detail.includes(`${table}_pkey`)) return false;
    throw error;
  }
}

/** The rows that belong to one record, as they are now. New ones go in before old ones come out. */
export async function replaceRows(table: string, parentColumn: string, parentId: string, rows: { id: string }[]) {
  if (rows.length) await run(`save ${table}`, supabase.from(table).upsert(rows));
  let old = supabase.from(table).delete().eq(parentColumn, parentId);
  if (rows.length) old = old.not("id", "in", `(${rows.map((row) => row.id).join(",")})`);
  await run(`clean up ${table}`, old);
}

/** It arrived without everything that belongs to it. Sending the same again finishes it. */
export class PartlySent extends Error {}
