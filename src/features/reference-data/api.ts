import { useQuery } from "@tanstack/react-query";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

/** Lists the admins keep: regions, categories and the like, by name. */
type NameList = "regions" | "rxrfq_categories";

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
