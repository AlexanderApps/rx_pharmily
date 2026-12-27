import type { AppName } from "@/shared/ui/app-label";
import type { IconName } from "@/shared/ui/icon";
import type { NotificationCategory } from "./types/notifications.types";

interface Kind {
  /** Leave out for one about the account itself. */
  app?: AppName;
  icon?: IconName;
}

/** What people can narrow the list down to, and every kind of notification that belongs there. */
export const NOTICE_SECTIONS: { id: string; label: string; kinds: Partial<Record<NotificationCategory, Kind>> }[] = [
  {
    id: "rfq",
    label: "RxRFQs",
    kinds: {
      rxrfq_new_entry: { app: "rfq" },
      rxrfq_response_received: { app: "rfq" },
      rxrfq_award_decision: { app: "rfq", icon: "trophy-outline" },
    },
  },
  {
    id: "mediscope",
    label: "MediScope",
    kinds: { mediscope_new_entry: { app: "mediscope" }, mediscope_response_received: { app: "mediscope" } },
  },
  {
    id: "donation",
    label: "Donations",
    kinds: {
      donation_new_entry: { app: "donation" },
      donation_claim_received: { app: "donation" },
      donation_claim_decision: { app: "donation" },
    },
  },
  {
    id: "job",
    label: "RxJobs",
    kinds: {
      jobs_new_entry: { app: "job" },
      jobs_application_received: { app: "job", icon: "account-arrow-right-outline" },
      jobs_application_status: { app: "job" },
    },
  },
  {
    id: "ad",
    label: "RxAds",
    kinds: { ads_status_decision: { app: "ad" }, ads_new_comment: { app: "ad", icon: "comment-outline" } },
  },
  { id: "community", label: "Community", kinds: { posts_new_comment: { icon: "comment-outline" } } },
  { id: "chat", label: "RxChat", kinds: { chat_new_message: { app: "chat" } } },
  {
    id: "help",
    label: "RxLink and help",
    kinds: {
      rxlink_new_entry: { app: "link" },
      rxlink_response_received: { app: "link" },
      consult_response_received: { icon: "lifebuoy" },
      pharmacist_response_received: { icon: "lifebuoy" },
      help_new_entry: { icon: "comment-question-outline" },
      formulary_request_decision: { icon: "clipboard-plus-outline" },
    },
  },
  {
    id: "account",
    label: "Your account",
    kinds: {
      kyc_decision: { icon: "shield-check-outline" },
      facility_member_added: { icon: "account-group-outline" },
      facility_added_to_organization: { icon: "domain" },
      facility_creation_decision: { icon: "domain" },
      organization_creation_decision: { icon: "domain" },
      facility_membership_request_received: { icon: "account-plus-outline" },
      facility_membership_decision: { icon: "account-check-outline" },
      facility_organization_request_received: { icon: "domain" },
      facility_organization_decision: { icon: "domain" },
      ownership_transfer_decision: { icon: "swap-horizontal" },
      ownership_transferred: { icon: "swap-horizontal" },
    },
  },
];

const ALL: Partial<Record<string, Kind>> = Object.assign({}, ...NOTICE_SECTIONS.map((section) => section.kinds));

export const kindOf = (category: string): Kind => ALL[category] ?? { icon: "bell-outline" };

/** The kinds in the chosen sections. None chosen means all of them, so there is nothing to ask for. */
export const kindsIn = (sections: string[]): string[] =>
  NOTICE_SECTIONS.filter((section) => sections.includes(section.id)).flatMap((section) => Object.keys(section.kinds));
