import type { PriceTemplateItem } from "@/features/profile/types/profile.types";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

/** One line of a facility's own price list, typed in, uploaded or synced from its ERP. */
export type PriceLine = PriceTemplateItem;

interface PriceRow {
  id: string;
  product: string;
  rate: number | string;
  unit: string | null;
  item_code: string | null;
  generic_name: string | null;
  atc_code: string | null;
  pack_size: number | null;
  currency: string | null;
}

/** The server gives at most this many rows at once. A synced list can be longer. */
const AT_ONCE = 1000;
const MOST_LINES = 10_000;

/** Everything on sale in all the price lists of one facility, by name. */
export async function fetchPriceLines(facilityId: string, signal: AbortSignal): Promise<PriceLine[]> {
  const rows: PriceRow[] = [];
  while (rows.length < MOST_LINES) {
    const page = await run<PriceRow[]>(
      "price list",
      supabase
        .from("price_template_items")
        .select(
          "id, product, rate, unit, item_code, generic_name, atc_code, pack_size, currency, list:price_templates!inner(facility_id)",
        )
        .eq("list.facility_id", facilityId)
        .eq("is_active", true)
        .order("product")
        .order("id")
        .range(rows.length, rows.length + AT_ONCE - 1)
        .abortSignal(signal)
        .overrideTypes<PriceRow[], { merge: false }>(),
    );
    rows.push(...page);
    if (page.length < AT_ONCE) break;
  }
  return rows.map((row) => ({
    id: row.id,
    product: row.product,
    rate: Number(row.rate),
    unit: row.unit ?? undefined,
    itemCode: row.item_code ?? undefined,
    genericName: row.generic_name ?? undefined,
    atcCode: row.atc_code ?? undefined,
    packSize: row.pack_size ?? undefined,
    currency: row.currency ?? undefined,
  }));
}

export const priceKeys = { lines: (facilityId: string) => ["price-lines", facilityId] as const };
