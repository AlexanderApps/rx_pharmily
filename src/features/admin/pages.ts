import type { Href } from "expo-router";
import type { TileTone } from "@/shared/ui/icon-tile";
import type { IconName } from "@/shared/ui/icon";
import type { QueueName } from "./queues";

interface AdminPage {
  label: string;
  icon: IconName;
  path: string;
  /** What someone finds there. */
  note: string;
}

/** Where people wait for an admin. */
export const QUEUE_PAGES: Record<QueueName, AdminPage & { tone: TileTone; isSuperadminOnly?: boolean }> = {
  kyc: { label: "KYC review", icon: "shield-check-outline", tone: "blue", path: "/admin/kyc", note: "People, facilities and organizations to check" },
  help: { label: "Questions and reports", icon: "comment-question-outline", tone: "chat", path: "/admin/help", note: "For a pharmacist, for advice, and what was reported" },
  facilities: { label: "Facilities", icon: "domain", tone: "link", path: "/admin/facilities", note: "New ones, joining, changes and owners" },
  rxlink: { label: "RxLink", icon: "pill", tone: "link", path: "/admin/rxlink", note: "People who look for a medicine" },
  ads: { label: "RxAds", icon: "bullhorn-outline", tone: "ad", path: "/admin/ads", note: "To approve, and what was reported" },
  formulary: { label: "Formulary", icon: "clipboard-plus-outline", tone: "amber", path: "/admin/formulary", note: "Medicines that were suggested" },
  payments: { label: "Payments", icon: "cash-clock", tone: "green", path: "/admin/payments", note: "Mobile money to look up", isSuperadminOnly: true },
  erp: { label: "ERP connections", icon: "link-variant", tone: "purple", path: "/admin/erp", note: "Facilities that connect their ERPNext" },
};

/** What an admin looks after now and then. */
export const CARE_PAGES: AdminPage[] = [
  { label: "People and accounts", icon: "account-search-outline", path: "/admin/people", note: "What they may do, suspend, ban" },
  { label: "Posts and listings", icon: "forum-outline", path: "/admin/content", note: "Hide what breaks the rules" },
  { label: "Medicines", icon: "pill", path: "/admin/medicines", note: "Everything in the formulary" },
  { label: "Answers in RxHelp", icon: "help-circle-outline", path: "/admin/answers", note: "The questions people ask" },
  { label: "Lists to choose from", icon: "format-list-bulleted", path: "/admin/lists", note: "Regions, units, groups and more" },
];

export const SUPERADMIN_PAGES: AdminPage[] = [
  { label: "Roles", icon: "shield-account-outline", path: "/admin/roles", note: "What each role can see and do" },
  { label: "App settings", icon: "tune-variant", path: "/admin/settings", note: "Titles, ratings, oldest version" },
];

const ALL: AdminPage[] = [
  ...Object.values(QUEUE_PAGES),
  ...CARE_PAGES,
  ...SUPERADMIN_PAGES,
  { label: "Admin hub", icon: "cog-outline", path: "/admin", note: "" },
];

const FOR_SUPERADMINS = [...SUPERADMIN_PAGES, ...Object.values(QUEUE_PAGES).filter(({ isSuperadminOnly }) => isSuperadminOnly)].map(({ path }) => path);

/** The page an address belongs to, also for one that isn't built yet. Nothing for one that this admin may not open. */
export const adminPageAt = (pathname: string, isSuperadmin: boolean): AdminPage | undefined =>
  ALL.find(({ path }) => path === pathname && (isSuperadmin || !FOR_SUPERADMINS.includes(path)));

export const ADMIN_HUB = { label: "Admin hub", href: "/admin" as Href };
