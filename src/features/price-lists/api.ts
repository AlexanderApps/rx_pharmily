import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { PriceTemplateItem } from "@/features/profile/types/profile.types";
import { AppError } from "@/lib/app-error";
import { addRow } from "@/lib/change-rows";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { PastedPrice } from "./read-prices";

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
export const fetchPriceLines = (facilityId: string, signal: AbortSignal) => fetchLines("list.facility_id", facilityId, signal);

async function fetchLines(column: "list.facility_id" | "price_template_id", id: string, signal: AbortSignal): Promise<PriceLine[]> {
  const rows: PriceRow[] = [];
  while (rows.length < MOST_LINES) {
    const page = await run<PriceRow[]>(
      "price list",
      supabase
        .from("price_template_items")
        .select(
          "id, product, rate, unit, item_code, generic_name, atc_code, pack_size, currency, list:price_templates!inner(facility_id)",
        )
        .eq(column, id)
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

export interface PriceList {
  id: string;
  title: string;
  /** It comes from the facility's ERP, and is only changed there. */
  isFromErp: boolean;
  count: number;
  /** When it was added, or last came in from the ERP. */
  changedAt: string;
}

interface ListRow {
  id: string;
  title: string;
  source: string;
  uploaded_at: string;
  synced_at: string | null;
  items: { count: number }[];
}

export const toPriceList = ({ id, title, source, uploaded_at, synced_at, items }: ListRow): PriceList => {
  const isFromErp = source === "erpnext";
  return {
    id,
    title: isFromErp ? "From your ERP" : title,
    isFromErp,
    count: items[0]?.count ?? 0,
    changedAt: (isFromErp && synced_at) || uploaded_at,
  };
};

export const priceKeys = {
  lines: (facilityId: string) => ["price-lines", facilityId] as const,
  lists: (facilityId: string) => ["price-lists", facilityId] as const,
  list: (id: string) => ["price-list", id] as const,
  counts: (facilityId: string) => ["price-list-counts", facilityId] as const,
};

/** The lists of one facility, newest first and the ERP's own at the end. */
export const usePriceLists = (facilityId: string) =>
  useQuery({
    queryKey: priceKeys.lists(facilityId),
    queryFn: async ({ signal }) => {
      const rows = await run<ListRow[]>(
        "price lists",
        supabase
          .from("price_templates")
          .select("id, title, source, uploaded_at, synced_at, items:price_template_items(count)")
          .eq("facility_id", facilityId)
          .eq("items.is_active", true)
          .order("uploaded_at", { ascending: false })
          .abortSignal(signal),
      );
      const lists = rows.map(toPriceList);
      return [...lists.filter((list) => !list.isFromErp), ...lists.filter((list) => list.isFromErp)];
    },
    enabled: !!facilityId,
  });

export const usePrices = (listId: string) =>
  useQuery({
    queryKey: priceKeys.list(listId),
    queryFn: ({ signal }) => fetchLines("price_template_id", listId, signal),
    enabled: !!listId,
  });

/** Everywhere a facility's prices are shown: here, on its page and in a quote. */
export const refreshPrices = (client: QueryClient, facilityId: string) =>
  Promise.all(
    [priceKeys.lists(facilityId), priceKeys.lines(facilityId), priceKeys.counts(facilityId)].map((queryKey) =>
      client.invalidateQueries({ queryKey }),
    ),
  );

const fileName = (title: string) => `${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prices"}.csv`;

/** Saving again after it broke off starts its products over, so none is in it twice. */
export async function addPriceList(id: string, facilityId: string, title: string, items: PastedPrice[]): Promise<void> {
  const isNew = await addRow("price_templates", "new price list", {
    id,
    facility_id: facilityId,
    title: title.trim(),
    file_name: fileName(title),
  });
  const products = supabase.from("price_template_items");
  if (!isNew) await run("start over", products.delete().eq("price_template_id", id));
  for (let start = 0; start < items.length; start += AT_ONCE) {
    const some = items.slice(start, start + AT_ONCE);
    await run("new prices", products.insert(some.map((item) => ({ price_template_id: id, ...item }))));
  }
}

export async function removePriceList(id: string): Promise<void> {
  const rows = await run<{ id: string }[]>("remove price list", supabase.from("price_templates").delete().eq("id", id).select("id"));
  if (!rows.length) throw new AppError("not-allowed", "remove price list: no row changed");
}
