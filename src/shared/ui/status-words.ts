import type { FormularyRequestStatus } from "@/features/catalog/types/catalog.types";
import type { ShownAdStatus } from "@/features/ads/types/ads.types";
import type { DonationStatus } from "@/features/donations/types/donation.types";
import type { ConsultStatus, PharmacistQuestionStatus, ReportStatus } from "@/features/help/types/help.types";
import type { MediscopeStatus } from "@/features/mediscope/types/mediscope.types";
import type { KycStatus } from "@/features/profile/types/profile.types";
import type { TransactionStatus } from "@/features/payments/types/payments.types";
import type { RxRfqResponseStatusType, RxRfqStatusType } from "@/features/rxrfqs/types/rxrfqs.types";
import type { RxLinkStatus } from "@/features/rxlink/types/rxlink.types";
import type { ApplicationStatus, ShownJobStatus } from "@/features/rxjobs/types/rxjobs.types";
import type { IconName } from "./icon";
import type { TagTone } from "./tag";

export interface StatusWord {
  label: string;
  tone: TagTone;
  icon: IconName;
}

const word = (label: string, tone: TagTone, icon: IconName): StatusWord => ({ label, tone, icon });

const open = (label = "Open") => word(label, "blue", "circle-slice-8");
const sent = () => word("Sent", "blue", "send");
const waiting = (label = "Waiting") => word(label, "amber", "clock-outline");
const good = (label: string, icon: IconName = "check-circle-outline") => word(label, "green", icon);
const bad = (label: string, icon: IconName = "close-circle-outline") => word(label, "red", icon);
const idle = (label: string, icon: IconName) => word(label, "grey", icon);

const draft = idle("Draft", "pencil-outline");
const closed = idle("Closed", "lock-outline");
const cancelled = idle("Cancelled", "cancel");
const expired = bad("Expired", "clock-alert-outline");

type RequestStatus = "pending" | "approved" | "accepted" | "rejected" | "merged";

/**
 * The word people see for each status in the database. The database keeps its own names,
 * and this is the only place that translates them.
 */
export const STATUS_WORDS = {
  rxrfq: {
    draft,
    published: open(),
    awarded: good("Awarded", "trophy-outline"),
    closed,
    cancelled,
    expired,
  } satisfies Record<RxRfqStatusType, StatusWord>,
  quote: {
    draft,
    submitted: sent(),
    underReview: waiting("Under review"),
    accepted: good("Accepted"),
    rejected: bad("Rejected"),
  } satisfies Record<RxRfqResponseStatusType, StatusWord>,
  mediscope: {
    draft,
    published: open(),
    fulfilled: good("Found"),
    closed,
    cancelled,
    expired,
  } satisfies Record<MediscopeStatus, StatusWord>,
  donation: {
    opened: open("Available"),
    hidden: idle("Hidden", "eye-off-outline"),
    closed,
  } satisfies Record<DonationStatus, StatusWord>,
  /** Claims, and everything an admin is asked to approve. */
  request: {
    pending: waiting(),
    approved: good("Approved"),
    accepted: good("Accepted"),
    rejected: bad("Rejected"),
    merged: idle("Merged", "source-merge"),
  } satisfies Record<RequestStatus, StatusWord>,
  application: {
    submitted: sent(),
    reviewing: waiting("Reviewing"),
    shortlisted: good("Shortlisted", "star-outline"),
    hired: good("Hired"),
    rejected: bad("Not selected"),
  } satisfies Record<ApplicationStatus, StatusWord>,
  /** The same, for whoever posted the job. */
  applicant: {
    submitted: { ...sent(), label: "New", icon: "circle-medium" },
    reviewing: waiting("Reviewing"),
    shortlisted: good("Shortlisted", "star-outline"),
    hired: good("Hired"),
    rejected: bad("Not selected"),
  } satisfies Record<ApplicationStatus, StatusWord>,
  rxlink: {
    pending: waiting(),
    acknowledged: word("Being looked for", "blue", "eye-outline"),
    responded: good("Answered"),
    rejected: bad("Not possible"),
    resolved: idle("Closed", "archive-check-outline"),
  } satisfies Record<RxLinkStatus, StatusWord>,
  /** RxHelp: a question to a pharmacist, advice, and something that was reported. */
  question: {
    pending: waiting(),
    answered: good("Answered"),
    closed,
  } satisfies Record<PharmacistQuestionStatus, StatusWord>,
  advice: {
    pending: waiting(),
    accepted: word("Talking", "blue", "chat-outline"),
    completed: good("Finished"),
    cancelled,
  } satisfies Record<ConsultStatus, StatusWord>,
  report: {
    submitted: sent(),
    in_review: waiting("Being looked at"),
    resolved: good("Solved"),
    dismissed: closed,
  } satisfies Record<ReportStatus, StatusWord>,
  /** A medicine that someone suggested for the formulary. */
  suggestion: {
    pending: waiting(),
    approved: word("Being added", "blue", "progress-check"),
    merged: good("In the formulary"),
    rejected: bad("Not added"),
  } satisfies Record<FormularyRequestStatus, StatusWord>,
  job: {
    open: open(),
    closed,
    cancelled,
    expired,
  } satisfies Record<ShownJobStatus, StatusWord>,
  ad: {
    unpaid: word("To pay", "amber", "cash-clock"),
    unpayable: bad("Payment cancelled", "cash-remove"),
    pending: waiting("In review"),
    approved: good("Live"),
    inactive: idle("Paused", "pause-circle-outline"),
    suspended: bad("Suspended", "alert-circle-outline"),
    banned: bad("Banned", "cancel"),
    rejected: bad("Not approved"),
    ended: idle("Ended", "clock-check-outline"),
    closed,
  } satisfies Record<ShownAdStatus, StatusWord>,
  payment: {
    pending: waiting(),
    paid: good("Paid"),
    cancelled,
  } satisfies Record<TransactionStatus, StatusWord>,
  kyc: {
    unverified: idle("Not verified", "circle-outline"),
    pending: waiting("Being checked"),
    verified: good("Verified", "shield-check-outline"),
    rejected: bad("Not accepted"),
  } satisfies Record<KycStatus, StatusWord>,
};

export type StatusOf = keyof typeof STATUS_WORDS;

/** A status added to the database later shows as itself in grey, never as a crash. */
export function statusWord(of: StatusOf, value: string): StatusWord {
  const words: Record<string, StatusWord> = STATUS_WORDS[of];
  return words[value] ?? idle(value, "circle-outline");
}
