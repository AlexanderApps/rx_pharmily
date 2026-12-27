import type { AccountRole } from "@/features/auth/types/auth.types";

/** One thing people can do. */
export interface Right {
  /** Its permission in the database, or its feature when it has no permission of its own. */
  key: string;
  /** "Applies", under the heading of its part of the app. */
  label: string;
  /** The same without the heading, where that isn't clear: "Applies for jobs". */
  alone?: string;
  /** The part of the app that opens with it. Without it, someone doesn't see the page at all. */
  feature?: string;
  hasNoPermission?: boolean;
}

interface RightGroup {
  title: string;
  rights: Right[];
}

const right = (key: string, label: string, more: Partial<Right> = {}): Right => ({ key, label, ...more });

/** Every permission in words, in the order of the sidebar. */
export const RIGHT_GROUPS: RightGroup[] = [
  {
    title: "RxRFQs",
    rights: [right("rxrfq.view", "Sees them", { feature: "RxRFQ" }), right("rxrfq.create", "Asks for quotes"), right("rxrfq.respond", "Sends quotes")],
  },
  {
    title: "MediScope",
    rights: [
      right("mediscope.view", "Sees searches", { feature: "MediScope" }),
      right("mediscope.create", "Posts a search", { alone: "Posts a MediScope search" }),
      right("mediscope.respond", "Answers one", { alone: "Answers MediScope searches" }),
    ],
  },
  {
    title: "Donations",
    rights: [
      right("donations.view", "Sees donations", { feature: "Donations" }),
      right("donations.create", "Gives something away"),
      right("donations.claim", "Asks for a donation"),
    ],
  },
  {
    title: "RxJobs",
    rights: [right("jobs.view", "Sees jobs", { feature: "Jobs" }), right("jobs.post", "Posts a job"), right("jobs.apply", "Applies", { alone: "Applies for jobs" })],
  },
  { title: "RxAds", rights: [right("ads.view", "Sees ads", { feature: "Ads" }), right("ads.create", "Places ads")] },
  {
    title: "Community",
    rights: [
      right("posts.view", "Sees posts", { feature: "Community" }),
      right("posts.create", "Writes posts"),
      right("posts.comment", "Comments", { alone: "Comments on posts" }),
      right("posts.react", "Likes and votes"),
    ],
  },
  { title: "RxChat", rights: [right("chat.use", "Uses RxChat", { feature: "RxChat" })] },
  { title: "RxLink", rights: [right("rxlink.view", "Sees their requests", { feature: "RxLink" }), right("rxlink.submit", "Looks for a medicine")] },
  {
    title: "Formulary",
    rights: [
      right("formulary.view", "Sees it", { feature: "Formulary" }),
      right("formulary.request", "Suggests a medicine"),
      right("price_checker", "Uses the Price Checker", { feature: "price_checker", hasNoPermission: true }),
    ],
  },
  {
    title: "RxVitals",
    rights: [right("vitals.view", "Sees their readings", { feature: "RxVital" }), right("vitals.create", "Adds a reading", { alone: "Adds a reading in RxVitals" })],
  },
  {
    title: "RxHelp",
    rights: [right("help.view", "Sees RxHelp", { feature: "RxHelp" }), right("help.ask_pharmacist", "Asks a pharmacist"), right("help.consult_request", "Asks for advice")],
  },
  {
    title: "Home and account",
    rights: [
      right("home_feed", "Sees the feed on Home", { feature: "home_feed", hasNoPermission: true }),
      right("profile.request_update", "Asks for a change to a checked profile", { feature: "Account" }),
      right("ownership_transfer.request", "Asks to run a facility", { feature: "Ownership Transfer" }),
      right("print.export", "Prints, and saves as PDF", { feature: "Print" }),
    ],
  },
];

const ALL = RIGHT_GROUPS.flatMap(({ rights }) => rights);

/** What someone does, and doesn't only see. The people page switches these for one person. */
export const ACTIONS: { key: string; label: string }[] = ALL.filter(({ key, hasNoPermission }) => !hasNoPermission && !key.endsWith(".view")).map(
  ({ key, label, alone }) => ({ key, label: alone ?? label }),
);

/** Permissions that were added to the database later. They show under their own description. */
export const unknownRights = (permissions: { key: string; description: string }[]): Right[] =>
  permissions.filter(({ key }) => !ALL.some((known) => known.key === key)).map(({ key, description }) => ({ key, label: description }));

/** Roles in the order of how much they can do. */
export const ROLES: { key: string; label: string; short?: string; note: string }[] = [
  { key: "public", label: "Everyone", note: "Basic use" },
  { key: "pss", label: "Pharmacy support staff", short: "Support staff", note: "Technicians and assistants" },
  { key: "pharmacist", label: "Pharmacist", note: "Comes with the verification" },
  { key: "auditor", label: "Auditor", note: "Sees everything, changes nothing" },
  { key: "admin", label: "Admin", note: "Sees Review and the admin hub" },
];

/** The ones an admin gives. Everyone has the first, and the last comes with running RxPharmily. */
export const GIVEN_ROLES = ROLES.filter(({ key }) => key !== "public" && key !== "admin");

export const RUNS: { value: AccountRole; label: string; help: string }[] = [
  { value: "user", label: "No", help: "Uses the app like others" },
  { value: "admin", label: "Admin", help: "Sees Review and the admin hub" },
  { value: "superadmin", label: "Superadmin", help: "Also payments, roles and settings" },
];

/** role → the permissions it gives, or the features it opens */
export type Granted = Record<string, Set<string>>;

export const isGiven = (granted: Granted, roles: string[], key: string) => roles.some((role) => granted[role]?.has(key));

/** On only when both the permission and the page that goes with it are. */
export const isRoleRight = (permissions: Granted, features: Granted, role: string, { key, feature, hasNoPermission }: Right): boolean =>
  (!!hasNoPermission || !!permissions[role]?.has(key)) && (!feature || !!features[role]?.has(feature));

export type Setting = "on" | "off" | "role";
