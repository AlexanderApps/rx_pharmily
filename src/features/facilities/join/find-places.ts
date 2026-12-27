import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";
import { TABLES, type PlaceKind } from "../place";

export interface FoundPlace {
  id: string;
  name: string;
  types: string[];
  region: string | null;
  imageUrl: string | null;
}

const MOST = 20;

/** The verified ones, by name, town or region. */
export async function findPlaces(kind: PlaceKind, text: string, signal: AbortSignal): Promise<FoundPlace[]> {
  const pattern = searchPattern(text);
  if (!pattern) return [];
  const rows = await run<{ id: string; name: string; type: string[] | string; region: string | null; logo_url: string | null }[]>(
    `find ${TABLES[kind]}`,
    supabase
      .from(TABLES[kind])
      .select("id, name, type, region, logo_url")
      .eq("kyc_status", "verified")
      .is("deleted_at", null)
      .or(`name.ilike."${pattern}",address.ilike."${pattern}",region.ilike."${pattern}"`)
      .order("name")
      .limit(MOST)
      .abortSignal(signal),
  );
  return rows.map(({ id, name, type, region, logo_url }) => ({
    id,
    name,
    types: Array.isArray(type) ? type : [type],
    region,
    imageUrl: logo_url,
  }));
}
