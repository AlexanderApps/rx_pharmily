import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { shownStatus } from "@/features/ads/api";
import type { AdCategory, AdStatus, ShownAdStatus } from "@/features/ads/types/ads.types";
import type { TransactionStatus } from "@/features/payments/types/payments.types";
import { olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { searchPattern } from "@/shared/utils/search-text";

export type AdView = "waiting" | "live" | "reported" | "all";

export interface AdItem {
  id: string;
  title: string;
  category: AdCategory;
  advertiser: string;
  status: ShownAdStatus;
  /** How many people reported it, that nobody has answered. */
  reportCount: number;
  /** Since when it waits, or when it was sent. */
  since: string;
}

export interface AdReport {
  id: string;
  reason: string;
  reporterId: string;
  reporter: string;
  createdAt: string;
}

/** What an admin can do with one. The server checks which fits. */
export type AdAction = "approve" | "reject" | "suspend" | "ban" | "show" | "ignore";

interface AdRow {
  id: string;
  title: string;
  category: AdCategory;
  status: AdStatus;
  created_at: string;
  expires_at: string | null;
  advertiser: { full_name: string } | null;
  payment: { status: TransactionStatus } | null;
}

interface ReportRow {
  created_at: string;
  reporter_id: string;
  ad: AdRow;
}

const columnsOf = (isPaymentNeeded = false) =>
  `id, title, category, status, created_at, expires_at, advertiser:profiles!advertiser_id(full_name), payment:payments!payment_id${isPaymentNeeded ? "!inner" : ""}(status)`;

export const adAdminKeys = {
  list: (view: AdView, text: string) => ["admin", "ads", "list", view, text],
  reports: (id: string) => ["admin", "ads", "reports", id],
};

export const adAdminHref = (id?: string) => `/admin/ads/record${id ? `?id=${id}` : ""}` as Href;

const toItem = (row: AdRow, reportCount = 0, since = row.created_at): AdItem => ({
  id: row.id,
  title: row.title,
  category: row.category,
  advertiser: row.advertiser?.full_name ?? "Advertiser not available",
  status: shownStatus(row.status, row.payment?.status, row.expires_at),
  reportCount,
  since,
});

/** One row for each ad, however many people reported it. It waits since the first of them. */
export function groupReports(rows: ReportRow[]): AdItem[] {
  const byAd = new Map<string, ReportRow[]>();
  for (const row of rows) byAd.set(row.ad.id, [...(byAd.get(row.ad.id) ?? []), row]);
  return [...byAd.values()].map((all) =>
    toItem(all[0].ad, new Set(all.map((one) => one.reporter_id)).size, all.map((one) => one.created_at).sort()[0]),
  );
}

const MOST = 500;

const fetchReported = async (signal: AbortSignal): Promise<AdItem[]> =>
  groupReports(
    await run<ReportRow[]>(
      "reported ads",
      supabase
        .from("ad_reports")
        .select(`created_at, reporter_id, ad:ads!ad_id!inner(${columnsOf()})`)
        .eq("status", "open")
        .is("ad.deleted_at", null)
        .order("created_at")
        .limit(MOST)
        .abortSignal(signal)
        .overrideTypes<ReportRow[], { merge: false }>(),
    ),
  );

const fetchToApprove = async (signal: AbortSignal): Promise<AdItem[]> =>
  (
    await run<AdRow[]>(
      "ads to approve",
      supabase
        .from("ads")
        .select(columnsOf(true))
        .eq("status", "pending")
        .eq("payment.status", "paid")
        .is("deleted_at", null)
        .order("created_at")
        .limit(MOST)
        .abortSignal(signal)
        .overrideTypes<AdRow[], { merge: false }>(),
    )
  ).map((row) => toItem(row));

export async function fetchAdminAds(view: AdView, text: string, cursor: Cursor | null, signal: AbortSignal): Promise<Page<AdItem>> {
  if (view === "reported") return { items: await fetchReported(signal), next: null };
  if (view === "waiting") {
    const [reported, toApprove] = await Promise.all([fetchReported(signal), fetchToApprove(signal)]);
    // One can be both. Its reports come first then.
    const isReported = new Set(reported.map(({ id }) => id));
    const items = [...reported, ...toApprove.filter(({ id }) => !isReported.has(id))];
    return { items: items.sort((a, b) => a.since.localeCompare(b.since)), next: null };
  }
  const pattern = searchPattern(text);
  let query = supabase.from("ads").select(columnsOf()).is("deleted_at", null);
  if (view === "live") query = query.eq("status", "approved").gt("expires_at", new Date().toISOString());
  if (pattern) query = query.or(`title.ilike."${pattern}",text.ilike."${pattern}"`);
  if (cursor) query = query.or(olderThan(cursor));
  const rows = await run<AdRow[]>(
    `ads ${view}`,
    query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE + 1)
      .abortSignal(signal)
      .overrideTypes<AdRow[], { merge: false }>(),
  );
  return toPage(rows, (row) => toItem(row));
}

/** What people said is wrong with it, and nobody has answered yet. */
export const useOpenReports = (adId: string | undefined) =>
  useQuery({
    queryKey: adAdminKeys.reports(adId ?? ""),
    queryFn: async ({ signal }): Promise<AdReport[]> => {
      type Row = { id: string; reason: string; created_at: string; reporter_id: string; reporter: { full_name: string } | null };
      const rows = await run<Row[]>(
        "reports about this ad",
        supabase
          .from("ad_reports")
          .select("id, reason, created_at, reporter_id, reporter:profiles!reporter_id(full_name)")
          .eq("ad_id", adId ?? "")
          .eq("status", "open")
          .order("created_at")
          .abortSignal(signal)
          .overrideTypes<Row[], { merge: false }>(),
      );
      return rows.map((row) => ({
        id: row.id,
        reason: row.reason,
        reporterId: row.reporter_id,
        reporter: row.reporter?.full_name ?? "Someone",
        createdAt: row.created_at,
      }));
    },
    enabled: !!adId,
  });

export const decideAd = (id: string, action: AdAction, reason: string) =>
  run(`${action} ad`, supabase.rpc("decide_ad", { p_ad_id: id, p_action: action, p_reason: reason || null }));
