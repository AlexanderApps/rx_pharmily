import { useQuery, type QueryClient } from "@tanstack/react-query";
import { run, runCounted } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { Waits } from "@/shared/layout/nav";

/** How many wait, and since when the longest one does. */
export interface Queue {
  count: number;
  oldest: string | null;
}

export type QueueName = "kyc" | "help" | "facilities" | "rxlink" | "ads" | "formulary" | "payments" | "erp";

const NOBODY: Queue = { count: 0, oldest: null };

/** Several lists that count as one. */
export const joinQueues = (queues: Queue[]): Queue =>
  queues.reduce(
    (all, { count, oldest }) => ({
      count: all.count + count,
      oldest: all.oldest && oldest ? (all.oldest < oldest ? all.oldest : oldest) : (all.oldest ?? oldest),
    }),
    NOBODY,
  );

type Counted = PromiseLike<{ data: { since: string | null }[] | null; error: { message: string } | null; count: number | null }>;

/** One request for both: the longest waiting row, and how many there are. */
async function look(label: string, request: Counted): Promise<Queue> {
  const { data, count } = await runCounted(`${label} waiting`, request);
  return { count, oldest: data?.[0]?.since ?? null };
}

const counted = { count: "exact" } as const;

/** Rows of a table that wait, by the day they were made. */
const rowsOf = (table: string, columns = "since:created_at") => supabase.from(table).select(columns, counted);

async function fetchKyc(signal: AbortSignal): Promise<Queue> {
  const sent = "since:kyc_submitted_at";
  const lists = [
    supabase.rpc("admin_profiles", {}, counted).select(sent),
    // The functions give an admin everything, which the tables themselves will stop doing.
    supabase.rpc("visible_facilities", {}, counted).select(sent),
    supabase.rpc("visible_organizations", {}, counted).select(sent),
  ];
  return joinQueues(
    await Promise.all(
      lists.map((list) =>
        look(
          "kyc",
          list.eq("kyc_status", "pending").is("deleted_at", null).order("kyc_submitted_at").limit(1).abortSignal(signal) as unknown as Counted,
        ),
      ),
    ),
  );
}

const REQUEST_TABLES = [
  "facility_creation_requests",
  "organization_creation_requests",
  "facility_membership_requests",
  "organization_membership_requests",
  "facility_organization_requests",
];

const first = (label: string, list: ReturnType<typeof rowsOf>, signal: AbortSignal) =>
  look(label, list.order("created_at").limit(1).abortSignal(signal) as unknown as Counted);

const fetchFacilities = async (signal: AbortSignal): Promise<Queue> =>
  joinQueues(
    await Promise.all([
      ...REQUEST_TABLES.map((table) => first(table, rowsOf(table).eq("status", "pending"), signal)),
      // Approved in the previous app, and not put in place there.
      first("changes", rowsOf("profile_update_requests").in("status", ["pending", "approved"]), signal),
      // It left empty ones behind, which nobody can answer.
      first("owners", rowsOf("ownership_transfer_requests").eq("status", "pending").neq("reason", ""), signal),
    ]),
  );

type Count = { count: "exact" };

/** Requests for advice where nobody has answered the last message, the longest waiting first. */
export const adviceThatWaits = (columns: string, options?: Count) =>
  supabase
    .from("consult_requests")
    .select(columns, options)
    .in("status", ["pending", "accepted"])
    .not("waits_since", "is", null)
    .order("waits_since");

/** The same for RxLink. One that either side closed doesn't wait. */
export const linksThatWait = (columns: string, options?: Count) =>
  supabase
    .from("rxlink_requests")
    .select(columns, options)
    .in("status", ["pending", "acknowledged", "responded"])
    .not("waits_since", "is", null)
    .is("requester_closed_at", null)
    .is("admin_closed_at", null)
    .order("waits_since");

/** An ad counts once, however many people reported it. */
async function fetchReportedAds(signal: AbortSignal): Promise<Queue> {
  const rows = await run<{ ad_id: string; created_at: string }[]>(
    "reported ads waiting",
    supabase
      .from("ad_reports")
      .select("ad_id, created_at, ad:ads!ad_id!inner(id)")
      .eq("status", "open")
      .is("ad.deleted_at", null)
      .order("created_at")
      .limit(500)
      .abortSignal(signal),
  );
  return { count: new Set(rows.map((row) => row.ad_id)).size, oldest: rows[0]?.created_at ?? null };
}

type OtherQueue = Exclude<QueueName, "kyc" | "facilities">;

const OTHERS: Record<OtherQueue, (signal: AbortSignal) => Promise<Queue>[]> = {
  help: (signal) => [
    first("questions", rowsOf("pharmacist_questions").eq("status", "pending"), signal),
    look("advice", adviceThatWaits("since:waits_since", counted).limit(1).abortSignal(signal) as unknown as Counted),
    first("reports", rowsOf("report_tickets").in("status", ["submitted", "in_review"]), signal),
  ],
  rxlink: (signal) => [look("rxlink", linksThatWait("since:waits_since", counted).limit(1).abortSignal(signal) as unknown as Counted)],
  ads: (signal) => [
    // One that isn't paid yet waits for its advertiser, not for an admin.
    first(
      "ads",
      rowsOf("ads", "since:created_at, payment:payments!payment_id!inner(status)").eq("status", "pending").eq("payment.status", "paid").is("deleted_at", null),
      signal,
    ),
    fetchReportedAds(signal),
  ],
  formulary: (signal) => [first("suggestions", rowsOf("formulary_requests").in("status", ["pending", "approved"]), signal)],
  payments: (signal) => [first("payments", rowsOf("payments").eq("status", "pending"), signal)],
  erp: (signal) => [first("erp", rowsOf("erp_connection_requests").eq("status", "pending"), signal)],
};

const KEY = ["admin", "waiting"];
const EVERY = 5 * 60_000;

/** For the sidebar, on every page. */
const useSideQueues = (enabled: boolean) =>
  useQuery({
    queryKey: [...KEY, "side"],
    queryFn: async ({ signal }) => {
      const [kyc, facilities] = await Promise.all([fetchKyc(signal), fetchFacilities(signal)]);
      return { kyc, facilities };
    },
    refetchInterval: EVERY,
    enabled,
  });

/** The numbers in the sidebar. */
export function useAdminWaits(isAdmin: boolean): Waits {
  const { data } = useSideQueues(isAdmin);
  if (!isAdmin || !data) return {};
  const waitOf = ({ count }: Queue) => ({ count, note: `${count} waiting` });
  return { kyc: waitOf(data.kyc), facilities: waitOf(data.facilities) };
}

/** Every queue, for the admin hub. */
export function useAllQueues() {
  const side = useSideQueues(true);
  const others = useQuery({
    queryKey: [...KEY, "others"],
    queryFn: async ({ signal }) => {
      const names = Object.keys(OTHERS) as OtherQueue[];
      const queues = await Promise.all(names.map(async (name) => joinQueues(await Promise.all(OTHERS[name](signal)))));
      return Object.fromEntries(names.map((name, index) => [name, queues[index]])) as Record<OtherQueue, Queue>;
    },
    refetchInterval: EVERY,
  });
  return {
    queues: side.data && others.data ? ({ ...side.data, ...others.data } satisfies Record<QueueName, Queue>) : undefined,
    error: side.error ?? others.error,
    refetch: () => void Promise.all([side.refetch(), others.refetch()]),
  };
}

/** The one that waits longest first, and the ones where nobody waits at the end. */
export const inOrder = (queues: Record<QueueName, Queue>): [QueueName, Queue][] =>
  (Object.entries(queues) as [QueueName, Queue][]).sort(([, a], [, b]) => (a.oldest ?? "9999").localeCompare(b.oldest ?? "9999"));

/** After a decision. */
export const refreshAdmin = (client: QueryClient) => client.invalidateQueries({ queryKey: ["admin"] });
