import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import type { Href } from "expo-router";
import { useMe } from "@/features/auth/me";
import { useMine } from "@/features/auth/mine";
import { donationKeys, donationTitle, fetchMyDonations, type MyDonation } from "@/features/donations/api";
import { fetchMySearches, mediscopeKeys, type SearchListItem } from "@/features/mediscope/api";
import { fetchMyJobs, jobKeys, type MyJob } from "@/features/rxjobs/api";
import { fetchMyRequests, rxRfqKeys, type RxRfqListItem } from "@/features/rxrfqs/api";
import type { NavCount } from "@/shared/layout/nav";
import { closesIn } from "@/shared/utils/time-left";
import type { MarketApp } from "./market";

/** Answers that came in and wait for this person to do something. */
export interface Waiting {
  app: MarketApp;
  count: number;
  /** "Quotes to compare" */
  label: string;
  note: string;
  /** It closes within a day. */
  isSoon: boolean;
  /** The same in one line, for a phone. */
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
  const closing = soon && `${soon.code} closes ${lower(closesIn(soon.deadline).end)}`;
  return {
    app: "rfq",
    count,
    label: count === 1 ? "Quote to look at" : "Quotes to compare",
    note: closing ?? (open.length === 1 ? open[0].title : `On ${open.length} requests`),
    isSoon: !!soon,
    line: soon
      ? `${closing?.split(",")[0]}, ${some(soon.quoteCount, "quote", "quotes")} in`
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
    label: count === 1 ? "MediScope answer" : "MediScope answers",
    note: open.length === 1 ? open[0].product : `On ${open.length} searches`,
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
    label: count === 1 ? "Donation claim" : "Donation claims",
    note: open.length === 1 ? donationTitle(open[0]) : "Waiting for your approval",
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
    label: count === 1 ? "New applicant" : "New applicants",
    note: open.length === 1 ? open[0].title : `For ${open.length} jobs`,
    isSoon: false,
    line: `${some(count, "new applicant", "new applicants")} for ${open.length === 1 ? open[0].title : `${open.length} jobs`}`,
    href: mineIn("jobs", open),
  };
}

const options = { refetchInterval: LOOK_AGAIN };

/**
 * What waits for this person, for the top of Home and the numbers in the sidebar. Each is kept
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

/** The two that have a number in the sidebar. */
export function countsOf(waiting: Waiting[]): Partial<Record<NavCount, number>> {
  const countIn = (app: MarketApp) => waiting.find((one) => one.app === app)?.count;
  return { rfqs: countIn("rfq"), mediscope: countIn("mediscope") };
}
