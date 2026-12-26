import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchProducts } from "@/features/catalog/api";
import { fetchPriceLines, priceKeys, type PriceLine } from "@/features/price-lists/api";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { RxRfqRecord } from "../api";
import { convert, suggestPriceLines, type PriceSuggestion } from "../utils/suggest-price-lines";

export interface Suggestions {
  /** Best first. Empty when the price list has nothing like it. */
  of: (itemId: string) => PriceSuggestion[];
  /** The whole price list, in the currency they asked for. */
  lines: PriceLine[];
  isReady: boolean;
  hasFailed: boolean;
}

const MINUTES = 60_000;
const none: PriceLine[] = [];

/** What the supplier's own price list has for each item on the request. */
export function useSuggestions(request: RxRfqRecord, facilityId: string | null): Suggestions {
  const medicineIds = useMemo(() => [...new Set(request.items.map((item) => item.medicineId))].sort(), [request.items]);
  const list = useQuery({
    queryKey: priceKeys.lines(facilityId ?? ""),
    queryFn: ({ signal }) => fetchPriceLines(facilityId ?? "", signal),
    enabled: !!facilityId,
    staleTime: 5 * MINUTES,
  });
  const products = useQuery({
    queryKey: ["products", medicineIds],
    queryFn: ({ signal }) => fetchProducts(medicineIds, signal),
    staleTime: 60 * MINUTES,
  });
  const choices = useQuery({
    queryKey: ["quote-choices", facilityId, medicineIds],
    queryFn: ({ signal }) =>
      run<{ product_id: string; item_key: string }[]>(
        "earlier choices",
        supabase
          .from("facility_quote_choices")
          .select("product_id, item_key")
          .eq("facility_id", facilityId ?? "")
          .in("product_id", medicineIds)
          .abortSignal(signal),
      ),
    enabled: !!facilityId,
  });

  const lines = useMemo(
    // A price in dollars says nothing about a quote in cedis.
    () => (list.data ?? none).filter((line) => !line.currency || line.currency === request.currency),
    [list.data, request.currency],
  );
  const found = useMemo(() => {
    const byItem = new Map<string, PriceSuggestion[]>();
    if (!products.data || !lines.length) return byItem;
    for (const item of request.items) {
      const earlier = (choices.data ?? []).filter((choice) => choice.product_id === item.medicineId);
      byItem.set(
        item.id,
        suggestPriceLines({
          product: products.data.get(item.medicineId),
          rfqUom: item.unit,
          allowAlternatives: item.allowsAlternatives,
          templates: [{ title: "", items: lines }],
          remembered: new Set(earlier.map((choice) => choice.item_key)),
        }),
      );
    }
    return byItem;
  }, [products.data, choices.data, lines, request.items]);

  return {
    of: (itemId) => found.get(itemId) ?? [],
    lines,
    isReady: !!list.data && !!products.data && !choices.isLoading,
    hasFailed: !!(list.error || products.error),
  };
}

/** "Box, GHS 140.00. Box of 28 → per tablet" */
export function describeLine({ line, unitNote, remembered, alternative }: PriceSuggestion): string {
  return [line.unit, unitNote, alternative ? "alternative" : null, remembered ? "chosen before" : null]
    .filter(Boolean)
    .join(" · ");
}

/** A line someone found by hand. They chose it, so it counts as certain, but its unit may still differ. */
export const asSuggestion = (line: PriceLine, unit: string): PriceSuggestion => ({
  line,
  templateTitle: "",
  confidence: 100,
  remembered: false,
  alternative: false,
  ...convert(line, unit),
});

/** The lines of the price list with all of these words in them. */
export function searchLines(lines: PriceLine[], text: string, most = 30): PriceLine[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return lines
    .filter((line) => {
      const name = `${line.product} ${line.genericName ?? ""} ${line.itemCode ?? ""}`.toLowerCase();
      return words.every((word) => name.includes(word));
    })
    .slice(0, most);
}
