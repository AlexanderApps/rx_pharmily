import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { Option } from "@/shared/ui/options";
import type { Product } from "./types/catalog.types";
import { searchPattern } from "@/shared/utils/search-text";

/** A medicine in a picker. The note is its active ingredient, when the name doesn't say it. */
export interface Medicine extends Option {
  /** What it is usually ordered in, such as "Box". */
  unit: string;
}

interface MedicineRow {
  id: string;
  name: string;
  default_unit: string | null;
  generic_name: string | null;
}

/** Medicines whose name or active ingredient has this in it. Names that start with it come first. */
export async function searchMedicines(text: string, signal?: AbortSignal, limit = 30): Promise<Medicine[]> {
  const pattern = searchPattern(text);
  if (!pattern) return [];
  let query = supabase
    .from("products")
    .select("id, name, default_unit, generic_name")
    .or(`name.ilike."${pattern}",generic_name.ilike."${pattern}"`)
    .is("deleted_at", null)
    .order("name")
    .limit(limit);
  if (signal) query = query.abortSignal(signal);
  const rows = await run<MedicineRow[]>("medicines", query);
  const start = text.trim().toLowerCase();
  const isLater = (medicine: Medicine) => Number(!medicine.label.toLowerCase().startsWith(start));
  return rows
    .map((row) => ({
      value: row.id,
      label: row.name,
      unit: row.default_unit ?? "",
      note:
        row.generic_name && !row.name.toLowerCase().includes(row.generic_name.toLowerCase())
          ? row.generic_name
          : undefined,
    }))
    .sort((a, b) => isLater(a) - isLater(b));
}

interface ProductRow {
  id: string;
  name: string;
  generic_name: string | null;
  strength: string | null;
  dosage_form: string | null;
  atc_code: string | null;
  pack_size: number | null;
}

/** What a medicine is made of, to find the same one in a facility's own price list. */
export async function fetchProducts(ids: string[], signal: AbortSignal): Promise<Map<string, Product>> {
  const rows = await run<ProductRow[]>(
    "medicines on a request",
    supabase
      .from("products")
      .select("id, name, generic_name, strength, dosage_form, atc_code, pack_size")
      .in("id", ids)
      .abortSignal(signal),
  );
  return new Map(
    rows.map((row) => [
      row.id,
      {
        id: row.id,
        name: row.name,
        genericName: row.generic_name ?? undefined,
        strength: row.strength ?? undefined,
        dosageForm: row.dosage_form ?? undefined,
        atcCode: row.atc_code ?? undefined,
        packSize: row.pack_size ?? undefined,
      },
    ]),
  );
}
