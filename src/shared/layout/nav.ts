import type { Href } from "expo-router";
import type { IconName } from "@/shared/ui/icon";

export interface NavItem {
  label: string;
  icon: IconName;
  href: Href;
  /** Work waiting on this person, such as open requests to answer. */
  count?: number;
  /** What the number stands for: "3 quotes on 2 requests". */
  countNote?: string;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

/** What the server says a person may see, by the names its role settings use. */
export type Feature =
  | "RxRFQ"
  | "MediScope"
  | "Donations"
  | "Jobs"
  | "Ads"
  | "RxLink"
  | "RxChat"
  | "Formulary"
  | "price_checker"
  | "RxVital"
  | "RxHelp";

export type NavCount = "rfqs" | "mediscope" | "donations" | "jobs" | "kyc" | "facilities";
export type Waits = Partial<Record<NavCount, { count: number; note: string }>>;

interface NavOptions {
  hasFeature: (feature: Feature) => boolean;
  /** Verified professionals, and people whose documents are being checked. */
  hasCommunity: boolean;
  isAdmin: boolean;
  waits?: Waits;
}

interface Entry {
  label: string;
  icon: IconName;
  path: string;
  feature?: Feature;
  count?: NavCount;
}

const MARKETPLACE: Entry[] = [
  { label: "RxRFQs", icon: "file-document-outline", path: "/rfqs", feature: "RxRFQ", count: "rfqs" },
  { label: "MediScope", icon: "heart-search", path: "/mediscope", feature: "MediScope", count: "mediscope" },
  { label: "Donations", icon: "hand-heart-outline", path: "/donations", feature: "Donations", count: "donations" },
  { label: "RxJobs", icon: "briefcase-outline", path: "/jobs", feature: "Jobs", count: "jobs" },
  { label: "RxAds", icon: "bullhorn-outline", path: "/ads", feature: "Ads" },
];

const TOOLS: Entry[] = [
  { label: "RxLink", icon: "pill", path: "/rxlink", feature: "RxLink" },
  { label: "Formulary", icon: "clipboard-plus-outline", path: "/formulary", feature: "Formulary" },
  { label: "Price Checker", icon: "cash-check", path: "/price-checker", feature: "price_checker" },
  { label: "RxVitals", icon: "heart-pulse", path: "/vitals", feature: "RxVital" },
  { label: "RxHelp", icon: "lifebuoy", path: "/help", feature: "RxHelp" },
];

const REVIEW: Entry[] = [
  { label: "KYC review", icon: "shield-check-outline", path: "/admin/kyc", count: "kyc" },
  { label: "Facilities", icon: "domain", path: "/admin/facilities", count: "facilities" },
  { label: "Admin hub", icon: "cog-outline", path: "/admin" },
];

/** The sidebar for one person. A group with nothing in it is left out. */
export function navFor({ hasFeature, hasCommunity, isAdmin, waits = {} }: NavOptions): NavGroup[] {
  const items = (entries: Entry[]): NavItem[] =>
    entries
      .filter(({ feature }) => !feature || hasFeature(feature))
      .map(({ label, icon, path, count }) => ({
        label,
        icon,
        href: path as Href,
        count: count && waits[count]?.count,
        countNote: count && waits[count]?.note,
      }));

  const groups: NavGroup[] = [
    {
      items: items([
        { label: "Home", icon: "home-outline", path: "/" },
        ...(hasCommunity
          ? ([
              { label: "Community", icon: "account-group-outline", path: "/community" },
              { label: "Bookmarks", icon: "bookmark-outline", path: "/bookmarks" },
            ] satisfies Entry[])
          : []),
      ]),
    },
    { label: "Marketplace", items: items(MARKETPLACE) },
    { label: "Tools", items: items(TOOLS) },
    { label: "Review", items: isAdmin ? items(REVIEW) : [] },
  ];
  return groups.filter((group) => group.items.length);
}

/**
 * The one item to light up: the longest address that the page is under, so /admin/kyc
 * lights KYC review and not Admin hub as well.
 */
export function currentHref(groups: NavGroup[], pathname: string, home = "/"): string | undefined {
  return groups
    .flatMap((group) => group.items.map((item) => String(item.href)))
    .filter((href) => pathname === href || (href !== home && pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}
