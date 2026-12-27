import dayjs from "dayjs";
import type { Href } from "expo-router";
import { fetchMyAds, type MyAd } from "@/features/ads/api";
import { moneyText } from "@/features/ads/plans";
import type { Mine } from "@/features/auth/mine";
import {
  donationTitle,
  fetchMyClaims,
  fetchMyDonations,
  outcomeOf as donationOutcome,
  titleOf,
  type MyClaim,
  type MyDonation,
} from "@/features/donations/api";
import {
  fetchMyAnswers,
  fetchMySearches,
  outcomeOf as searchOutcome,
  type MyAnswer,
  type SearchListItem,
} from "@/features/mediscope/api";
import {
  applicantsText,
  fetchMyApplications,
  fetchMyJobs,
  type MyApplication,
  type MyJob,
} from "@/features/rxjobs/api";
import { fetchMyQuotes, fetchMyRequests, type QuoteListItem, type RxRfqListItem } from "@/features/rxrfqs/api";
import { PAGE_SIZE, type Cursor, type Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { Feature } from "@/shared/layout/nav";
import type { AppName } from "@/shared/ui/app-label";
import { statusWord, type StatusWord } from "@/shared/ui/status-words";
import { formatCurrency } from "@/shared/utils/format";

/** One thing this person did. */
export interface HistoryEntry {
  id: string;
  app: AppName;
  /** "You sent a quote" */
  did: string;
  title: string;
  /** Who it was with, or how many answered. */
  who: string;
  amount: string;
  status: StatusWord;
  createdAt: string;
  /** Nothing when it can't be opened any more. */
  href?: Href;
  /** A request that was awarded. What it came to is looked up afterwards. */
  isAwarded?: boolean;
}

export type HistoryShow = "all" | "posted" | "answered";

export const HISTORY_SECTIONS = [
  { app: "rfq", label: "RxRFQs", feature: "RxRFQ" },
  { app: "mediscope", label: "MediScope", feature: "MediScope" },
  { app: "donation", label: "Donations", feature: "Donations" },
  { app: "job", label: "RxJobs", feature: "Jobs" },
  { app: "ad", label: "RxAds", feature: "Ads" },
] as const satisfies { app: AppName; label: string; feature: Feature }[];

export type HistoryApp = (typeof HISTORY_SECTIONS)[number]["app"];

const REMOVED: StatusWord = { label: "Removed", tone: "red", icon: "alert-circle-outline" };
const unlessRemoved = (isRemoved: boolean, word: StatusWord) => (isRemoved ? REMOVED : word);
const count = (number: number, one: string, many: string) =>
  number ? `${number} ${number === 1 ? one : many}` : `No ${many}`;

// --- Each kind of record as an entry ---------------------------------------------------

export const fromRequest = (one: RxRfqListItem): HistoryEntry => ({
  id: one.id,
  app: "rfq",
  did: "You asked for quotes",
  title: one.title,
  who: count(one.quoteCount, "quote", "quotes"),
  amount: "",
  status: unlessRemoved(one.isRemoved, statusWord("rxrfq", one.status)),
  createdAt: one.createdAt,
  href: `/rfqs/record?view=mine&id=${one.id}` as Href,
  isAwarded: one.status === "awarded",
});

export const fromQuote = (one: QuoteListItem): HistoryEntry => ({
  id: one.id,
  app: "rfq",
  did: "You sent a quote",
  title: one.request?.title ?? "A request that isn't shown any more",
  who: one.request?.facilityName ?? "",
  amount: formatCurrency(one.total, one.currency),
  status: unlessRemoved(one.isRemoved, statusWord("quote", one.status)),
  createdAt: one.createdAt,
  href: `/rfqs/quote?id=${one.id}` as Href,
});

export const fromSearch = (one: SearchListItem): HistoryEntry => ({
  id: one.id,
  app: "mediscope",
  did: "You searched for a medicine",
  title: one.product,
  who: one.foundAt ?? searchOutcome(one),
  amount: "",
  status: unlessRemoved(one.isRemoved, statusWord("mediscope", one.status)),
  createdAt: one.createdAt,
  href: `/mediscope/record?view=mine&id=${one.id}` as Href,
});

export const fromAnswer = (one: MyAnswer): HistoryEntry => ({
  id: one.id,
  app: "mediscope",
  did: "You answered a search",
  title: one.search?.product ?? "A search that isn't shown any more",
  who: one.search?.facilityName ?? "",
  amount: formatCurrency(one.price, one.currency),
  status: unlessRemoved(
    one.isRemoved,
    one.search?.isChosen
      ? { label: "Chosen", tone: "green", icon: "check-circle-outline" }
      : { label: "Sent", tone: "blue", icon: "send" },
  ),
  createdAt: one.createdAt,
  href: one.search ? (`/mediscope/record?view=answers&id=${one.requestId}` as Href) : undefined,
});

export const fromDonation = (one: MyDonation): HistoryEntry => ({
  id: one.id,
  app: "donation",
  did: "You gave a donation",
  title: donationTitle(one),
  who: donationOutcome(one),
  amount: "",
  status: unlessRemoved(one.isRemoved, statusWord("donation", one.status)),
  createdAt: one.createdAt,
  href: `/donations/record?view=mine&id=${one.id}` as Href,
});

export const fromClaim = (one: MyClaim): HistoryEntry => ({
  id: one.id,
  app: "donation",
  did: "You asked for a donation",
  title: titleOf(
    one.items.map((item) => item.product),
    one.donation?.code ?? "Not finished",
  ),
  who: one.donation?.facilityName ?? "",
  amount: "",
  status: unlessRemoved(one.isRemoved, statusWord("request", one.status)),
  createdAt: one.createdAt,
  href: `/donations/record?view=claims&claim=${one.id}` as Href,
});

export const fromJob = (one: MyJob): HistoryEntry => ({
  id: one.id,
  app: "job",
  did: "You posted a job",
  title: one.title,
  who: applicantsText(one),
  amount: "",
  status: unlessRemoved(one.isRemoved, statusWord("job", one.status)),
  createdAt: one.createdAt,
  href: `/jobs/record?view=mine&id=${one.id}` as Href,
});

export const fromApplication = (one: MyApplication): HistoryEntry => ({
  id: one.id,
  app: "job",
  did: "You applied for a job",
  title: one.job?.title ?? "A job that isn't shown any more",
  who: one.job?.company ?? "",
  amount: "",
  status: unlessRemoved(one.isRemoved, statusWord("application", one.status)),
  createdAt: one.appliedAt,
  href: one.job ? (`/jobs/record?view=applied&id=${one.jobId}` as Href) : undefined,
});

export const fromAd = (one: MyAd): HistoryEntry => ({
  id: one.id,
  app: "ad",
  did: "You created an ad",
  title: one.title,
  who: "",
  amount: moneyText(one.plan.price),
  status: statusWord("ad", one.status),
  createdAt: one.createdAt,
  href: `/ads/record?view=mine&id=${one.id}` as Href,
});

// --- Reading ---------------------------------------------------------------------------

type Load = (userId: string, cursor: Cursor | null, signal: AbortSignal) => Promise<Page<HistoryEntry>>;

interface Source {
  app: HistoryApp;
  show: Exclude<HistoryShow, "all">;
  load: Load;
}

const as = async <T>(page: Promise<Page<T>>, toEntry: (item: T) => HistoryEntry): Promise<Page<HistoryEntry>> => {
  const { items, next } = await page;
  return { items: items.map(toEntry), next };
};

// Only what they did themselves. The lists of each section also hold what colleagues did.
const only = (userId: string): Mine => ({ userId, facilityIds: [] });

// A draft hasn't happened yet, so drafts are left out.
const SOURCES: Source[] = [
  {
    app: "rfq",
    show: "posted",
    load: (userId, cursor, signal) =>
      as(
        fetchMyRequests(only(userId), "", ["published", "expired", "closed", "awarded", "cancelled"], cursor, signal),
        fromRequest,
      ),
  },
  { app: "rfq", show: "answered", load: (userId, cursor, signal) => as(fetchMyQuotes(only(userId), "", [], cursor, signal), fromQuote) },
  {
    app: "mediscope",
    show: "posted",
    load: (userId, cursor, signal) =>
      as(
        fetchMySearches(only(userId), "", ["published", "expired", "fulfilled", "closed", "cancelled"], cursor, signal),
        fromSearch,
      ),
  },
  { app: "mediscope", show: "answered", load: (userId, cursor, signal) => as(fetchMyAnswers(only(userId), "", cursor, signal), fromAnswer) },
  { app: "donation", show: "posted", load: (userId, cursor, signal) => as(fetchMyDonations(only(userId), "", [], cursor, signal), fromDonation) },
  { app: "donation", show: "answered", load: (userId, cursor, signal) => as(fetchMyClaims(only(userId), "", [], cursor, signal), fromClaim) },
  { app: "job", show: "posted", load: (userId, cursor, signal) => as(fetchMyJobs(userId, "", [], cursor, signal), fromJob) },
  { app: "job", show: "answered", load: (userId, cursor, signal) => as(fetchMyApplications(userId, "", [], cursor, signal), fromApplication) },
  { app: "ad", show: "posted", load: (userId, cursor, signal) => as(fetchMyAds(userId, "", "all", cursor, signal), fromAd) },
];

const newestFirst = (a: HistoryEntry, b: HistoryEntry) =>
  a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1;

/**
 * One page out of several lists. Each list gives its newest ones, so together they hold the
 * newest of all. What doesn't fit is asked for again by the next page.
 */
export function mergePages(pages: Page<HistoryEntry>[]): Page<HistoryEntry> {
  const all = pages.flatMap((page) => page.items).sort(newestFirst);
  const items = all.slice(0, PAGE_SIZE);
  const last = items.at(-1);
  const hasMore = all.length > items.length || pages.some((page) => page.next);
  return { items, next: hasMore && last ? { createdAt: last.createdAt, id: last.id } : null };
}

/** What the awarded requests came to. The request itself only says which quote won. */
async function fetchAwardedAmounts(ids: string[], signal: AbortSignal): Promise<Map<string, string>> {
  interface Row {
    id: string;
    rxrfq_id: string;
    grand_total: number | string;
    currency: string;
    request: { awarded_vendor_id: string | null } | null;
  }
  const rows = await run<Row[]>(
    "awarded amounts",
    supabase
      .from("rxrfq_responses")
      .select("id, rxrfq_id, grand_total, currency, request:rxrfqs!rxrfq_id(awarded_vendor_id)")
      .in("rxrfq_id", ids)
      .abortSignal(signal)
      .overrideTypes<Row[], { merge: false }>(),
  );
  return new Map(
    rows
      .filter((row) => row.request?.awarded_vendor_id === row.id)
      .map((row) => [row.rxrfq_id, formatCurrency(Number(row.grand_total), row.currency)]),
  );
}

/** What this person did across the sections, newest first. */
export async function fetchHistory(
  userId: string,
  apps: HistoryApp[],
  show: HistoryShow,
  cursor: Cursor | null,
  signal: AbortSignal,
): Promise<Page<HistoryEntry>> {
  const sources = SOURCES.filter((source) => apps.includes(source.app) && (show === "all" || source.show === show));
  const page = mergePages(await Promise.all(sources.map((source) => source.load(userId, cursor, signal))));
  const awarded = page.items.filter((entry) => entry.isAwarded);
  if (!awarded.length) return page;
  // The list is worth showing without them.
  const amounts = await fetchAwardedAmounts(
    awarded.map((entry) => entry.id),
    signal,
  ).catch(() => new Map<string, string>());
  return { ...page, items: page.items.map((entry) => ({ ...entry, amount: amounts.get(entry.id) ?? entry.amount })) };
}

export interface Month {
  /** "December 2026" */
  label: string;
  entries: HistoryEntry[];
}

export function byMonth(entries: HistoryEntry[]): Month[] {
  const months: Month[] = [];
  for (const entry of entries) {
    const label = dayjs(entry.createdAt).format("MMMM YYYY");
    const last = months.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else months.push({ label, entries: [entry] });
  }
  return months;
}

export const historyKey = (userId: string, apps: HistoryApp[], show: HistoryShow) => ["history", userId, apps, show] as const;
