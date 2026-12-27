import { useQuery } from "@tanstack/react-query";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { Option } from "@/shared/ui/options";

/** Lists the admins keep: regions, categories and the like, by name. */
type NameList = "regions" | "rxrfq_categories" | "facility_types" | "units_of_measurement" | "medication_categories" | "job_categories" | "insurance_providers";

const HOUR = 60 * 60_000;

/** The names, for a filter or a picker. They hardly ever change, so once an hour is enough. */
export function useNames(list: NameList, enabled = true): string[] {
  const { data } = useQuery({
    queryKey: ["names", list],
    queryFn: async ({ signal }) => {
      const rows = await run<{ name: string }[]>(list, supabase.from(list).select("name").order("name").abortSignal(signal));
      return rows.map((row) => row.name);
    },
    staleTime: HOUR,
    enabled,
  });
  return data ?? [];
}

/** Currencies and delivery terms go by a code, which is also what is saved. */
export function useCodes(list: "currencies" | "incoterms"): Option[] {
  const { data } = useQuery({
    queryKey: ["codes", list],
    queryFn: ({ signal }) =>
      list === "currencies"
        ? run<{ code: string; name: string }[]>(
            list,
            supabase.from(list).select("code, name").order("code").abortSignal(signal),
          ).then((rows) => rows.map(({ code, name }): Option => ({ value: code, label: code, note: name })))
        : run<{ code: string; description: string | null }[]>(
            list,
            supabase.from(list).select("code, description").order("code").abortSignal(signal),
          ).then((rows) =>
            rows.map(({ code, description }): Option => ({ value: code, label: code, note: description ?? undefined })),
          ),
    staleTime: HOUR,
  });
  return data ?? [];
}
