import { useQuery } from "@tanstack/react-query";
import { runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { NavCount } from "@/shared/layout/nav";

const only = { count: "exact", head: true } as const;

const REQUEST_TABLES = [
  "facility_creation_requests",
  "organization_creation_requests",
  "facility_membership_requests",
  "organization_membership_requests",
  "facility_organization_requests",
];

/** What waits for an admin. Only counts, so the sidebar doesn't load whole queues. */
export function useWaitingCounts(isAdmin: boolean): Partial<Record<NavCount, number>> {
  const { data } = useQuery({
    queryKey: ["waiting-counts"],
    queryFn: async ({ signal }) => {
      const count = (label: string, request: Parameters<typeof runCount>[1]) => runCount(`${label} waiting`, request);
      const [kyc, facilities] = await Promise.all([
        Promise.all([
          count("people", supabase.rpc("admin_profiles", {}, only).eq("kyc_status", "pending").abortSignal(signal)),
          count("facilities", supabase.from("facilities").select("id", only).eq("kyc_status", "pending").abortSignal(signal)),
          count("organizations", supabase.from("organizations").select("id", only).eq("kyc_status", "pending").abortSignal(signal)),
        ]),
        Promise.all(
          REQUEST_TABLES.map((table) =>
            count(table, supabase.from(table).select("id", only).eq("status", "pending").abortSignal(signal)),
          ),
        ),
      ]);
      const sum = (counts: number[]) => counts.reduce((total, one) => total + one, 0);
      return { kyc: sum(kyc), facilities: sum(facilities) };
    },
    refetchInterval: 5 * 60_000,
    enabled: isAdmin,
  });
  return isAdmin ? (data ?? {}) : {};
}
