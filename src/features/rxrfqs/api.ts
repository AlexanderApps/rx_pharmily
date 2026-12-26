import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { RxRfqStatusType } from "./types/rxrfqs.types";

/** One row in a list. The items and quotes load when the request is opened. */
export interface RxRfqListItem {
  id: string;
  code: string;
  title: string;
  status: RxRfqStatusType;
  deadline: string;
  createdAt: string;
  itemCount: number;
  facilityName: string;
  facilityLocation: string;
}

interface RxRfqListRow {
  id: string;
  code: string;
  description: string;
  status: RxRfqStatusType;
  submission_deadline: string;
  created_at: string;
  facility: { name: string; location: string | null } | null;
  items: { count: number }[];
}

const LIST_COLUMNS =
  "id, code, description, status, submission_deadline, created_at, facility:facilities(name, location), items:rxrfq_items(count)";

export function toListItem(row: RxRfqListRow): RxRfqListItem {
  return {
    id: row.id,
    code: row.code,
    title: row.description || row.code,
    status: row.status,
    deadline: row.submission_deadline,
    createdAt: row.created_at,
    itemCount: row.items[0]?.count ?? 0,
    // Missing when the facility is banned or deleted.
    facilityName: row.facility?.name ?? "Facility not available",
    facilityLocation: row.facility?.location ?? "",
  };
}

/** The requests anyone can still quote on, newest first. */
export async function fetchOpenRxRfqs(cursor: Cursor | null, signal: AbortSignal): Promise<Page<RxRfqListItem>> {
  let query = supabase
    .from("rxrfqs")
    .select(LIST_COLUMNS)
    .eq("status", "published")
    .gt("submission_deadline", new Date().toISOString())
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(olderThan(cursor));

  const rows = await run<RxRfqListRow[]>("open RxRFQs", query.abortSignal(signal).overrideTypes<RxRfqListRow[], { merge: false }>());
  return toPage(rows, toListItem);
}

export const rxRfqKeys = {
  all: ["rxrfqs"] as const,
  open: () => [...rxRfqKeys.all, "open"] as const,
};
