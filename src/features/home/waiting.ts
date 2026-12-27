import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import type { Href } from "expo-router";
import { useMe } from "@/features/auth/me";
import { useMine } from "@/features/auth/mine";
import { donationKeys, fetchMyDonations, type MyDonation } from "@/features/donations/api";
import { fetchMySearches, mediscopeKeys, type SearchListItem } from "@/features/mediscope/api";
import { fetchMyJobs, jobKeys, type MyJob } from "@/features/rxjobs/api";
import { fetchMyRequests, rxRfqKeys, type RxRfqListItem } from "@/features/rxrfqs/api";
import type { NavCount, Waits } from "@/shared/layout/nav";
import { closesIn } from "@/shared/utils/time-left";
import type { MarketApp } from "./market";

/** Answers that came in and wait for this person to do something. */
export interface Waiting {
  app: MarketApp;
  count: number;
  /** It closes within a day. */
  isSoon: boolean;
  /** What it is: "3 quotes on 2 requests". */
  line: string;
  href: Href;
}

const LOOK_AGAIN = 5 * 60_000;
const KEPT_DAYS = 30;

/** One that closed long ago without a choice isn't waiting any more. */
const isRecent = (deadline: string) => dayjs().diff(deadline, "day") < KEPT_DAYS;

const total = <T>(items: T[], count: (item: T) => number) => items.reduce((sum, item) => sum + count(item), 0);
const some = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const lower = (words: string) => words[0].toLowerCase() + words.slice(1);

/** Straight to it when there is only one, and otherwise to one's own list. */
const mineIn = (section: string, items: { id: string }[]) =>
  (items.length === 1 ? `/${section}/record?view=mine&id=${items[0].id}` : `/${section}?view=mine`) as Href;

export function quotesWaiting(requests: RxRfqListItem[]): Waiting | null {
  const open = requests
    .filter((one) => one.quoteCount && !one.isRemoved && isRecent(one.deadline))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  if (!open.length) return null;
  const count = total(open, (one) => one.quoteCount);
  const soon = open.find((one) => one.status === "published" && closesIn(one.deadline).isSoon);
  return {
    app: "rfq",
    count,
    isSoon: !!soon,
    line: soon
      ? `${soon.code} closes ${lower(closesIn(soon.deadline).end).split(",")[0]}, ${some(soon.quoteCount, "quote", "quotes")} in`
      : open.length === 1
        ? `${some(count, "quote", "quotes")} on ${open[0].code}`
        : `${count} quotes on ${open.length} requests`,
    href: soon ? (`/rfqs/record?view=mine&id=${soon.id}` as Href) : mineIn("rfqs", open),
  };
}

export function answersWaiting(searches: SearchListItem[]): Waiting | null {
  const open = searches.filter((one) => one.answerCount && !one.isRemoved && isRecent(one.deadline));
  if (!open.length) return null;
  const count = total(open, (one) => one.answerCount);
  return {
    app: "mediscope",
    count,
    isSoon: false,
    line: open.length === 1 ? `${some(count, "answer", "answers")} for ${open[0].product}` : `${count} answers on ${open.length} searches`,
    href: mineIn("mediscope", open),
  };
}

export function claimsWaiting(donations: MyDonation[]): Waiting | null {
  const open = donations.filter((one) => one.waiting && !one.isRemoved);
  if (!open.length) return null;
  const count = total(open, (one) => one.waiting);
  return {
    app: "donation",
    count,
    isSoon: false,
    line: `${some(count, "claim", "claims")} waiting for your approval`,
    href: mineIn("donations", open),
  };
}

export function applicantsWaiting(jobs: MyJob[]): Waiting | null {
  const open = jobs.filter((one) => one.fresh && !one.isRemoved);
  if (!open.length) return null;
  const count = total(open, (one) => one.fresh);
  return {
    app: "job",
    count,
    isSoon: false,
    line: `${some(count, "new applicant", "new applicants")} for ${open.length === 1 ? open[0].title : `${open.length} jobs`}`,
    href: mineIn("jobs", open),
  };
}

const options = { refetchInterval: LOOK_AGAIN };

/**
 * What waits for this person, for Home on a phone and the numbers in the sidebar. Each is kept
 * under its own section, so awarding or approving something there counts it again here.
 */
export function useWaitingForMe(): Waiting[] {
  const me = useMe();
  const mine = useMine();
  const has = (feature: (typeof me.features)[number]) => me.features.includes(feature);
  const quotes = useQuery({
    ...options,
    queryKey: [...rxRfqKeys.all, "waiting", mine],
    queryFn: async ({ signal }) => quotesWaiting((await fetchMyRequests(mine, "", ["published", "expired"], null, signal)).items),
    enabled: has("RxRFQ"),
  });
  const answers = useQuery({
    ...options,
    queryKey: [...mediscopeKeys.all, "waiting", mine],
    queryFn: async ({ signal }) => answersWaiting((await fetchMySearches(mine, "", ["published", "expired"], null, signal)).items),
    enabled: has("MediScope"),
  });
  const claims = useQuery({
    ...options,
    queryKey: [...donationKeys.all, "waiting", mine],
    queryFn: async ({ signal }) => claimsWaiting((await fetchMyDonations(mine, "", ["opened"], null, signal)).items),
    enabled: has("Donations"),
  });
  const applicants = useQuery({
    ...options,
    queryKey: [...jobKeys.all, "waiting", me.id],
    queryFn: async ({ signal }) => applicantsWaiting((await fetchMyJobs(me.id, "", ["open"], null, signal)).items),
    enabled: has("Jobs"),
  });
  return [quotes, answers, claims, applicants].flatMap(({ data }) => data ?? []);
}

const IN_NAV: Record<MarketApp, NavCount> = { rfq: "rfqs", mediscope: "mediscope", donation: "donations", job: "jobs" };

/** For the sidebar: each section's number, and what it stands for. */
export const waitsOf = (waiting: Waiting[]): Waits =>
  Object.fromEntries(waiting.map(({ app, count, line }) => [IN_NAV[app], { count, note: line }]));
