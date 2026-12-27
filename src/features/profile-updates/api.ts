import { useQuery, type QueryClient } from "@tanstack/react-query";
import { addRow } from "@/lib/change-rows";
import type { Owner } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { checkPhoneNumber } from "@/shared/utils/phone-number";
import type { Values } from "./fields";
import type { ProfileUpdateRequestStatus, SupportingDocument } from "./types/profile-update.types";

/** The last change someone asked for. */
export interface LastRequest {
  id: string;
  /** Said yes to, but not put in place yet, still counts as waiting. */
  state: "waiting" | "refused" | "done";
  /** Which fields it is about. */
  keys: string[];
  reason: string | null;
  sentAt: string;
}

interface Row {
  id: string;
  status: ProfileUpdateRequestStatus;
  changes: Record<string, unknown>;
  review_comment: string | null;
  created_at: string;
}

const STATES = { pending: "waiting", approved: "waiting", rejected: "refused", merged: "done" } as const;

export const toLastRequest = (row: Row): LastRequest => ({
  id: row.id,
  state: STATES[row.status],
  keys: Object.keys(row.changes),
  reason: row.review_comment,
  sentAt: row.created_at,
});

const keyOf = ({ type, id }: Owner) => ["change-request", type, id];

export function useLastRequest(owner: Owner, enabled = true) {
  return useQuery({
    queryKey: keyOf(owner),
    queryFn: async ({ signal }) => {
      const rows = await run<Row[]>(
        "change request",
        supabase
          .from("profile_update_requests")
          .select("id, status, changes, review_comment, created_at")
          .eq("entity_type", owner.type)
          .eq("entity_id", owner.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .abortSignal(signal),
      );
      return rows[0] ? toLastRequest(rows[0]) : null;
    },
    enabled,
  });
}

interface NewRequest {
  id: string;
  owner: Owner;
  userId: string;
  now: Values;
  changes: Values;
  documents: SupportingDocument[];
}

/** An admin says yes or no. Nothing changes until then. */
export async function askForChange(client: QueryClient, { id, owner, userId, now, changes, documents }: NewRequest): Promise<void> {
  const wanted: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(changes)) {
    // In the form the codes are sent to.
    wanted[key] = (key === "phone" ? checkPhoneNumber(value).e164 : value) || null;
  }
  await addRow("profile_update_requests", "ask for a change", {
    id,
    entity_type: owner.type,
    entity_id: owner.id,
    requested_by: userId,
    changes: wanted,
    previous_values: Object.fromEntries(Object.keys(changes).map((key) => [key, now[key] || null])),
    supporting_documents: documents,
  });
  // The first line of the history the admins see. The request counts without it.
  await run(
    "log the request",
    supabase.from("profile_update_request_events").insert({ request_id: id, event_type: "submitted", actor_id: userId }),
  ).catch(() => {});
  await client.invalidateQueries({ queryKey: keyOf(owner) });
}
