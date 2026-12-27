import { useQuery, type QueryClient } from "@tanstack/react-query";
import { searchMedicines, type Medicine } from "@/features/catalog/api";
import type { FormularyRequestStatus } from "@/features/catalog/types/catalog.types";
import { uploadAppImage } from "@/lib/app-image-storage";
import { AppError } from "@/lib/app-error";
import { addRow } from "@/lib/change-rows";
import { afterName, olderThan, PAGE_SIZE, toNamePage, toPage, type Cursor, type NameCursor, type Page } from "@/lib/pages";
import { run, runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { plainName, searchPattern } from "@/shared/utils/search-text";

/** A medicine as the formulary shows it. What isn't known is empty. */
export interface FormularyItem {
  id: string;
  name: string;
  ingredient: string;
  strength: string;
  form: string;
  unit: string;
  group: string;
}

interface ProductRow {
  id: string;
  name: string;
  generic_name: string | null;
  strength: string | null;
  dosage_form: string | null;
  default_unit: string | null;
  pack_size: number | null;
  category: string | null;
}

/** "Box of 100", or only "Box" when nobody knows how many are in it. */
export const unitText = (unit: string | null, packSize: number | null) =>
  !unit ? "" : packSize && packSize > 1 ? `${unit} of ${packSize}` : unit;

const toItem = (row: ProductRow): FormularyItem => ({
  id: row.id,
  name: row.name,
  ingredient: row.generic_name ?? "",
  strength: row.strength ?? "",
  form: row.dosage_form ?? "",
  unit: unitText(row.default_unit, row.pack_size),
  group: row.category ?? "",
});

export const formularyKeys = {
  items: (search: string, group: string) => ["formulary", "items", search, group] as const,
  count: (search: string, group: string) => ["formulary", "count", search, group] as const,
  mine: (userId: string) => ["formulary", "mine", userId] as const,
  similar: (name: string) => ["formulary", "similar", name] as const,
};

const fitting = (search: string) => {
  const pattern = searchPattern(search);
  return pattern ? `name.ilike."${pattern}",generic_name.ilike."${pattern}"` : null;
};

/** By name, those with this in their name or active ingredient. An empty group is all of them. */
export async function fetchFormulary(
  search: string,
  group: string,
  cursor: NameCursor | null,
  signal: AbortSignal,
): Promise<Page<FormularyItem, NameCursor>> {
  let query = supabase
    .from("products")
    .select("id, name, generic_name, strength, dosage_form, default_unit, pack_size, category")
    .is("deleted_at", null)
    .order("name")
    .order("id")
    .limit(PAGE_SIZE + 1);
  const words = fitting(search);
  if (words) query = query.or(words);
  if (group) query = query.eq("category", group);
  if (cursor) query = query.or(afterName(cursor));
  return toNamePage(await run<ProductRow[]>("formulary", query.abortSignal(signal)), toItem);
}

/** How many there are, for this search and group. */
export function useFormularyCount(search: string, group: string): number | undefined {
  const { data } = useQuery({
    queryKey: formularyKeys.count(search, group),
    queryFn: ({ signal }) => {
      let query = supabase.from("products").select("id", { count: "exact", head: true }).is("deleted_at", null);
      const words = fitting(search);
      if (words) query = query.or(words);
      if (group) query = query.eq("category", group);
      return runCount("formulary count", query.abortSignal(signal));
    },
  });
  return data;
}

/** A medicine that this person asked for. */
export interface Suggestion {
  id: string;
  name: string;
  /** "Antibiotics, box" */
  note: string;
  createdAt: string;
  status: FormularyRequestStatus;
  happened: string;
}

interface SuggestionRow {
  id: string;
  product_name: string;
  category: string | null;
  default_unit: string | null;
  status: FormularyRequestStatus;
  review_comment: string | null;
  created_at: string;
  product: { name: string } | null;
}

export function happenedText({ status, review_comment, product }: Pick<SuggestionRow, "status" | "review_comment" | "product">): string {
  if (status === "pending") return "An admin looks at it.";
  if (status === "approved") return "Approved. It shows in the formulary soon.";
  if (status === "merged") return product ? `Added as “${product.name}”.` : "It is in the formulary.";
  return review_comment?.trim() || "An admin didn't add it, and gave no reason.";
}

const toSuggestion = (row: SuggestionRow): Suggestion => ({
  id: row.id,
  name: row.product_name,
  note: row.category ? [row.category, row.default_unit?.toLowerCase()].filter(Boolean).join(", ") : (row.default_unit ?? ""),
  createdAt: row.created_at,
  status: row.status,
  happened: happenedText(row),
});

/** An admin can read everyone's, so this asks for their own. */
export async function fetchMySuggestions(userId: string, cursor: Cursor | null, signal: AbortSignal): Promise<Page<Suggestion>> {
  let query = supabase
    .from("formulary_requests")
    .select(
      "id, product_name, category, default_unit, status, review_comment, created_at, product:products!formulary_requests_resulting_product_id_fkey(name)",
    )
    .eq("created_by", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<SuggestionRow[]>(
    "my suggestions",
    query.abortSignal(signal).overrideTypes<SuggestionRow[], { merge: false }>(),
  );
  return toPage(rows, toSuggestion);
}

export const refreshSuggestions = (client: QueryClient, userId: string) =>
  client.invalidateQueries({ queryKey: formularyKeys.mine(userId) });

const wordsOf = (text: string) => plainName(text).split(" ");

/** The ones that share the most words with it, best first. */
export function closest<T extends { label: string }>(name: string, medicines: T[], most = 4): T[] {
  const wanted = new Set(wordsOf(name));
  const shared = (one: T) => wordsOf(one.label).filter((word) => wanted.has(word)).length;
  return [...medicines].sort((a, b) => shared(b) - shared(a)).slice(0, most);
}

export const isSameName = (a: string, b: string) => plainName(a) === plainName(b);

/** What the formulary already has by that first word: "Azithromycin". */
export function useSimilar(name: string): Medicine[] {
  const [first = ""] = wordsOf(name);
  const { data } = useQuery({
    queryKey: formularyKeys.similar(first),
    queryFn: ({ signal }) => searchMedicines(first, signal, 50),
    enabled: first.length > 3,
  });
  return first.length > 3 && data ? closest(name, data) : [];
}

export interface NewSuggestion {
  id: string;
  name: string;
  group: string | null;
  unit: string | null;
  why: string;
  photoUrl: string | null;
}

export const sendSuggestion = ({ id, name, group, unit, why, photoUrl }: NewSuggestion, userId: string) =>
  addRow("formulary_requests", "new suggestion", {
    id,
    product_name: name.trim(),
    category: group || null,
    default_unit: unit || null,
    notes: why.trim() || null,
    image_uri: photoUrl,
    created_by: userId,
  });

export async function storePackPhoto(uri: string, fileName: string): Promise<string> {
  const result = await uploadAppImage(uri, "formulary", fileName);
  if (!result.ok) throw new AppError("other", result.error);
  return result.url;
}
