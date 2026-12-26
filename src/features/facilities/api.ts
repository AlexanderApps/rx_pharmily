import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { Option } from "@/shared/ui/options";
import { searchPattern } from "@/shared/utils/search-text";

/** Facilities by name, for a picker. */
export async function searchFacilities(text: string, signal: AbortSignal): Promise<Option[]> {
  const pattern = searchPattern(text);
  if (!pattern) return [];
  const rows = await run<{ id: string; name: string; location: string | null }[]>(
    "facilities",
    supabase.from("facilities").select("id, name, location").ilike("name", pattern).order("name").limit(30).abortSignal(signal),
  );
  return rows.map(({ id, name, location }) => ({ value: id, label: name, note: location ?? undefined }));
}
