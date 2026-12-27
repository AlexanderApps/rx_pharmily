import dayjs from "dayjs";
import type { Href } from "expo-router";
import type { Permission } from "@/features/auth/me";
import type { Mine } from "@/features/auth/mine";
import { fetchAvailable, titleOf, type AvailableItem } from "@/features/donations/api";
import { fetchMarket as fetchSearches, type SearchListItem } from "@/features/mediscope/api";
import { fetchJobs, type JobListItem } from "@/features/rxjobs/api";
import { fetchMarket as fetchRequests, type RxRfqListItem } from "@/features/rxrfqs/api";
import { mergePages, type Cursor, type Page } from "@/lib/pages";
import type { Feature } from "@/shared/layout/nav";
import type { IconName } from "@/shared/ui/icon";
import { amountText } from "@/shared/utils/amount";
import { closesIn } from "@/shared/utils/time-left";

export type MarketApp = "rfq" | "mediscope" | "donation" | "job";

/** One thing someone can answer, whichever section it is from. */
export interface MarketEntry {
  id: string;
  app: MarketApp;
  title: string;
  /** What there is to know about it: "12 items". Empty when the title says it all. */
  note: string;
  noteIcon: IconName;
  who: string;
  place: string;
  /** Nothing for one that stays open until it is gone. */
  closes: { end: string; isSoon: boolean } | null;
  createdAt: string;
  isOwn: boolean;
  href: Href;
}

/** The sections, and what someone does with a record there. */
export const MARKET_SECTIONS: {
  app: MarketApp;
  label: string;
  feature: Feature;
  answer: string;
  permission: Permission;
}[] = [
  { app: "rfq", label: "RxRFQs", feature: "RxRFQ", answer: "Send quote", permission: "rxrfq.respond" },
  { app: "mediscope", label: "MediScope", feature: "MediScope", answer: "I have this", permission: "mediscope.respond" },
  { app: "donation", label: "Donations", feature: "Donations", answer: "Claim", permission: "donations.claim" },
  { app: "job", label: "RxJobs", feature: "Jobs", answer: "Apply", permission: "jobs.apply" },
];

const recordOf = (section: string, id: string) => `/${section}/record?id=${encodeURIComponent(id)}` as Href;

export const fromRequest = (one: RxRfqListItem, { facilityIds }: Mine): MarketEntry => ({
  id: one.id,
  app: "rfq",
  title: one.title,
  note: `${one.itemCount} ${one.itemCount === 1 ? "item" : "items"}`,
  noteIcon: "pill",
  who: one.facilityName,
  place: one.facilityLocation,
  closes: closesIn(one.deadline),
  createdAt: one.createdAt,
  isOwn: facilityIds.includes(one.facilityId),
  href: recordOf("rfqs", one.id),
});

export const fromSearch = (one: SearchListItem, { facilityIds }: Mine): MarketEntry => ({
  id: one.id,
  app: "mediscope",
  title: one.product,
  note: "",
  noteIcon: "pill",
  who: one.facilityName,
  place: one.facilityLocation,
  closes: closesIn(one.deadline),
  createdAt: one.createdAt,
  isOwn: facilityIds.includes(one.facilityId),
  href: recordOf("mediscope", one.id),
});

/** Each donation once, with what is left in it. Its first item is the one that expires first. */
export function fromDonations(items: AvailableItem[], { facilityIds }: Mine): MarketEntry[] {
  const donations = new Map<string, AvailableItem[]>();
  for (const item of items) donations.set(item.donationId, [...(donations.get(item.donationId) ?? []), item]);
  return [...donations].map(([id, [first, ...rest]]) => ({
    id,
    app: "donation",
    title: rest.length
      ? titleOf([first, ...rest].map((item) => item.product), "")
      : `${first.product}, ${amountText(first.quantity, first.unit)}`,
    note: `Expires ${rest.length ? "from " : ""}${dayjs(first.expires).format("MMM YYYY")}`,
    noteIcon: "calendar-clock",
    who: first.facilityName,
    place: first.facilityLocation,
    closes: null,
    createdAt: first.createdAt,
    isOwn: facilityIds.includes(first.facilityId),
    href: recordOf("donations", id),
  }));
}

export const fromJob = (one: JobListItem, { userId }: Mine): MarketEntry => ({
  id: one.id,
  app: "job",
  title: one.title,
  note: one.pay,
  noteIcon: "cash",
  who: one.company,
  place: one.place,
  closes: one.deadline ? closesIn(one.deadline) : null,
  createdAt: one.createdAt,
  isOwn: one.postedBy === userId,
  href: recordOf("jobs", one.id),
});

type Load = (mine: Mine, cursor: Cursor | null, signal: AbortSignal) => Promise<Page<MarketEntry>>;

async function as<T>(page: Promise<Page<T>>, toEntries: (items: T[]) => MarketEntry[]): Promise<Page<MarketEntry>> {
  const { items, next } = await page;
  return { items: toEntries(items), next };
}

const LOADS: Record<MarketApp, Load> = {
  rfq: (mine, cursor, signal) =>
    as(fetchRequests("", { regions: [], categories: [] }, cursor, signal), (items) => items.map((one) => fromRequest(one, mine))),
  mediscope: (mine, cursor, signal) =>
    as(fetchSearches("", [], cursor, signal), (items) => items.map((one) => fromSearch(one, mine))),
  donation: (mine, cursor, signal) =>
    as(fetchAvailable("", { months: 0, regions: [], categories: [] }, cursor, signal), (items) => fromDonations(items, mine)),
  job: (mine, cursor, signal) =>
    as(fetchJobs("", { types: [], categories: [], isNeededNow: false }, cursor, signal), (items) =>
      items.map((one) => fromJob(one, mine)),
    ),
};

/** What others need or give away, across the sections, newest first. One's own are in the sections themselves. */
export async function fetchMarket(apps: MarketApp[], mine: Mine, cursor: Cursor | null, signal: AbortSignal): Promise<Page<MarketEntry>> {
  const page = mergePages(await Promise.all(apps.map((app) => LOADS[app](mine, cursor, signal))));
  return { ...page, items: page.items.filter((entry) => !entry.isOwn) };
}

export const marketKey = (mine: Mine, apps: MarketApp[]) => ["market", mine, apps] as const;
