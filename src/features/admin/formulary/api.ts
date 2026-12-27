import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import type { FormularyRequestStatus } from "@/features/catalog/types/catalog.types";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow } from "@/lib/change-rows";
import { afterName, olderThan, PAGE_SIZE, toNamePage, toPage, type Cursor, type NameCursor, type Page } from "@/lib/pages";
import { run, runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";
import { toDraft, toRow, type MedicineDraft, type MedicineRow } from "./medicine";

export const formularyAdminKeys = {
  suggestions: (isDone: boolean) => ["admin", "formulary", "suggestions", isDone],
  suggestion: (id: string) => ["admin", "formulary", "suggestion", id],
  medicines: (search: string, group: string, isOut: boolean) => ["admin", "formulary", "medicines", search, group, isOut],
  count: (search: string, group: string, isOut: boolean) => ["admin", "formulary", "count", search, group, isOut],
  uses: (ids: string[]) => ["admin", "formulary", "uses", ...ids],
};

export const suggestionHref = (id?: string) => `/admin/formulary/record${id ? `?id=${id}` : ""}` as Href;

// --- Suggestions -----------------------------------------------------------------------

export interface SuggestionItem {
  id: string;
  name: string;
  /** "Antibiotics, box" */
  note: string;
  person: string;
  status: FormularyRequestStatus;
  createdAt: string;
}

export interface SuggestionCase extends SuggestionItem {
  personId: string;
  group: string | null;
  unit: string | null;
  why: string;
  photoUrl: string | null;
  /** What they read when it wasn't added. */
  reason: string | null;
  /** The name it has in the formulary now. */
  addedAs: string | null;
  sentCount: number;
  addedCount: number;
}

interface SuggestionRow {
  id: string;
  product_name: string;
  category: string | null;
  default_unit: string | null;
  status: FormularyRequestStatus;
  created_at: string;
  person: { id: string; full_name: string } | null;
}

interface CaseRow extends SuggestionRow {
  notes: string | null;
  image_uri: string | null;
  review_comment: string | null;
  product: { name: string } | null;
}

const COLUMNS = "id, product_name, category, default_unit, status, created_at, person:profiles!created_by(id, full_name)";

export const toSuggestion = (row: SuggestionRow): SuggestionItem => ({
  id: row.id,
  name: row.product_name,
  note: [row.category, row.category ? row.default_unit?.toLowerCase() : row.default_unit].filter(Boolean).join(", ") || "No group given",
  person: row.person?.full_name ?? "Someone",
  status: row.status,
  createdAt: row.created_at,
});

const MOST_WAITING = 200;

/** The previous app approved first and added later, so an approved one still waits. */
export const isWaiting = (status: FormularyRequestStatus) => status === "pending" || status === "approved";

export async function fetchSuggestions(isDone: boolean, cursor: Cursor | null, signal: AbortSignal): Promise<Page<SuggestionItem>> {
  let query = supabase
    .from("formulary_requests")
    .select(COLUMNS)
    .in("status", isDone ? ["merged", "rejected"] : ["pending", "approved"])
    .order("created_at", { ascending: !isDone })
    .order("id", { ascending: !isDone })
    .limit(isDone ? PAGE_SIZE + 1 : MOST_WAITING);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<SuggestionRow[]>("suggestions", query.abortSignal(signal).overrideTypes<SuggestionRow[], { merge: false }>());
  return isDone ? toPage(rows, toSuggestion) : { items: rows.map(toSuggestion), next: null };
}

export const useSuggestionCase = (id: string | undefined) =>
  useQuery({
    queryKey: formularyAdminKeys.suggestion(id ?? ""),
    queryFn: async ({ signal }): Promise<SuggestionCase> => {
      const row = await run<CaseRow | null>(
        "suggestion",
        supabase
          .from("formulary_requests")
          .select(`${COLUMNS}, notes, image_uri, review_comment, product:products!formulary_requests_resulting_product_id_fkey(name)`)
          .eq("id", id ?? "")
          .abortSignal(signal)
          .maybeSingle()
          .overrideTypes<CaseRow, { merge: false }>(),
      );
      if (!row) throw new AppError("not-found", "suggestion: no such suggestion");
      const personId = row.person?.id ?? "";
      const theirs = await run<{ status: string }[]>(
        "their suggestions",
        supabase.from("formulary_requests").select("status").eq("created_by", personId).limit(1000).abortSignal(signal),
      );
      return {
        ...toSuggestion(row),
        personId,
        group: row.category,
        unit: row.default_unit,
        why: row.notes?.trim() ?? "",
        photoUrl: row.image_uri,
        reason: row.review_comment?.trim() || null,
        addedAs: row.product?.name ?? null,
        sentCount: theirs.length,
        addedCount: theirs.filter(({ status }) => status === "merged").length,
      };
    },
    enabled: !!id,
  });

/** The medicine and the answer are saved together. The server tells whoever suggested it. */
export const addSuggested = (id: string, draft: MedicineDraft, note: string) =>
  run("add suggested medicine", supabase.rpc("decide_suggestion", { p_request_id: id, p_is_approved: true, p_medicine: toRow(draft), p_reason: note || null }));

export const declineSuggestion = (id: string, reason: string) =>
  run("decline suggestion", supabase.rpc("decide_suggestion", { p_request_id: id, p_is_approved: false, p_reason: reason }));

// --- Medicines -------------------------------------------------------------------------

export interface MedicineItem extends MedicineDraft {
  id: string;
  isOut: boolean;
}

type Row = MedicineRow & { id: string; deleted_at: string | null };

const fitting = (search: string) => {
  const pattern = searchPattern(search);
  return pattern ? `name.ilike."${pattern}",generic_name.ilike."${pattern}"` : null;
};

export async function fetchMedicines(
  search: string,
  group: string,
  isOut: boolean,
  cursor: NameCursor | null,
  signal: AbortSignal,
): Promise<Page<MedicineItem, NameCursor>> {
  let query = supabase
    .from("products")
    .select("id, name, generic_name, strength, dosage_form, category, default_unit, pack_size, atc_code, deleted_at")
    .order("name")
    .order("id")
    .limit(PAGE_SIZE + 1);
  query = isOut ? query.not("deleted_at", "is", null) : query.is("deleted_at", null);
  const words = fitting(search);
  if (words) query = query.or(words);
  if (group) query = query.eq("category", group);
  if (cursor) query = query.or(afterName(cursor));
  return toNamePage(await run<Row[]>("medicines", query.abortSignal(signal)), (row) => ({ id: row.id, isOut: !!row.deleted_at, ...toDraft(row) }));
}

export const useMedicineCount = (search: string, group: string, isOut: boolean) =>
  useQuery({
    queryKey: formularyAdminKeys.count(search, group, isOut),
    queryFn: ({ signal }) => {
      let query = supabase.from("products").select("id", { count: "exact", head: true });
      query = isOut ? query.not("deleted_at", "is", null) : query.is("deleted_at", null);
      const words = fitting(search);
      if (words) query = query.or(words);
      if (group) query = query.eq("category", group);
      return runCount("medicine count", query.abortSignal(signal));
    },
  }).data;

export const addMedicine = (id: string, draft: MedicineDraft, userId: string) =>
  addRow("products", "add medicine", { id, ...toRow(draft), created_by: userId });

export const changeMedicine = (id: string, draft: MedicineDraft, userId: string) =>
  changeRow("products", "change medicine", id, { ...toRow(draft), updated_by: userId });

/** One that is out can't be chosen any more. What was saved with it keeps it. */
export const takeMedicinesOut = (ids: string[], userId: string) =>
  run("take medicines out", supabase.from("products").update({ deleted_at: new Date().toISOString(), deleted_by: userId }).in("id", ids));

export const putMedicineBack = (id: string) => changeRow("products", "put medicine back", id, { deleted_at: null, deleted_by: null });

/** How often each is on a request or a quote. */
export const useMedicineUses = (ids: string[]) =>
  useQuery({
    queryKey: formularyAdminKeys.uses(ids),
    queryFn: async ({ signal }) => {
      const rows = (await run<unknown>("medicine uses", supabase.rpc("medicine_uses", { p_ids: ids }).abortSignal(signal))) as { id: string; uses: number }[];
      return new Map(rows.map(({ id, uses }) => [id, Number(uses)]));
    },
    enabled: ids.length > 0,
  }).data;

export const mergeMedicines = (keep: string, drop: string[]) => run("merge medicines", supabase.rpc("merge_medicines", { p_keep: keep, p_drop: drop }));

/** What everyone sees of the formulary. */
export const refreshFormulary = (client: QueryClient) => client.invalidateQueries({ queryKey: ["formulary"] });
