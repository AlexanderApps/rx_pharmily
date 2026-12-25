import { supabase } from "@/lib/supabase";

export type DeletableContent = "donation" | "job" | "mediscope_request" | "ad";

/**
 * Hides one of the user's own items for everyone; the row is kept, so an admin
 * can restore it. A plain `.delete()` is superadmin-only in the database and
 * fails silently for everyone else (no error, nothing removed), so the result
 * here says whether anything was actually deleted.
 */
export async function softDeleteContent(type: DeletableContent, id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("soft_delete_content", { p_type: type, p_id: id });
  if (error) {
    console.warn(`[soft-delete] ${type} failed:`, error.message);
    return false;
  }
  if (data !== true) {
    console.warn(`[soft-delete] ${type} ${id}: nothing deleted (missing, already deleted, or not yours)`);
    return false;
  }
  return true;
}
