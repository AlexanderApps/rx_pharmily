import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";
import type { FoundPrice } from "./compare";

/** Two letters fit half of any list. */
export const isEnough = (text: string) => (searchPattern(text)?.length ?? 0) - 2 >= 3;

/** More than anyone reads through. The screen says so when it is reached. */
export const MOST_FOUND = 500;

interface Row {
  price_template_id: string;
  product: string;
  unit: string | null;
  rate: number | string;
  currency: string | null;
}

/** Every price in these lists whose name, active ingredient or item code has this in it. */
export const useFoundPrices = (text: string, listIds: string[]) =>
  useQuery({
    queryKey: ["found-prices", text, listIds],
    queryFn: async ({ signal }): Promise<FoundPrice[]> => {
      const pattern = searchPattern(text);
      const rows = await run<Row[]>(
        "find prices",
        supabase
          .from("price_template_items")
          .select("price_template_id, product, unit, rate, currency")
          .in("price_template_id", listIds)
          .eq("is_active", true)
          .or(`product.ilike."${pattern}",generic_name.ilike."${pattern}",item_code.ilike."${pattern}"`)
          .order("product")
          .order("id")
          .limit(MOST_FOUND)
          .abortSignal(signal),
      );
      return rows.map((row) => ({
        listId: row.price_template_id,
        product: row.product,
        unit: row.unit,
        rate: Number(row.rate),
        // An uploaded list has no currency of its own.
        currency: row.currency ?? "GHS",
      }));
    },
    enabled: isEnough(text) && listIds.length > 0,
    placeholderData: keepPreviousData,
  });
