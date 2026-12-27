import type { AppName } from "@/shared/ui/app-label";
import type { IconName } from "@/shared/ui/icon";
import type { Feature } from "@/shared/layout/nav";
import type { NotificationCategory } from "./types/notifications.types";

export interface Choice {
  label: string;
  /** When it comes. */
  help: string;
  /** What it switches. More than one where nobody would want only half. */
  kinds: NotificationCategory[];
  /** Nobody else gets these. */
  isForAdmins?: boolean;
}

export interface ChoiceGroup {
  label: string;
  app?: AppName;
  icon: IconName;
  /** Only for people who have this section. Everyone when left out. */
  feature?: Feature;
  choices: Choice[];
}

export const CHOICES: ChoiceGroup[] = [
  {
    label: "RxRFQ",
    app: "rfq",
    icon: "file-document-outline",
    feature: "RxRFQ",
    choices: [
      { label: "New RxRFQ posted", help: "Any facility asks for quotes", kinds: ["rxrfq_new_entry"] },
      { label: "Quote on my RxRFQ", help: "A supplier answers you", kinds: ["rxrfq_response_received"] },
      { label: "Award decisions", help: "Your quote is chosen, or not", kinds: ["rxrfq_award_decision"] },
    ],
  },
  {
    label: "RxJobs",
    app: "job",
    icon: "briefcase-outline",
    feature: "Jobs",
    choices: [
      { label: "New job", help: "Any new listing", kinds: ["jobs_new_entry"] },
      { label: "New applicant", help: "Someone applies to your job", kinds: ["jobs_application_received"] },
      { label: "My applications", help: "An employer updates your status", kinds: ["jobs_application_status"] },
    ],
  },
  {
    label: "MediScope",
    app: "mediscope",
    icon: "heart-search",
    feature: "MediScope",
    choices: [
      { label: "New search", help: "Any facility looks for a product", kinds: ["mediscope_new_entry"] },
      { label: "Answer to my search", help: "Someone has what you need", kinds: ["mediscope_response_received"] },
    ],
  },
  {
    label: "RxChat",
    app: "chat",
    icon: "chat-outline",
    feature: "RxChat",
    choices: [{ label: "New messages", help: "Someone writes to you", kinds: ["chat_new_message"] }],
  },
  {
    label: "Donations",
    app: "donation",
    icon: "hand-heart-outline",
    feature: "Donations",
    choices: [
      { label: "New donation", help: "Any facility gives something away", kinds: ["donation_new_entry"] },
      { label: "Claim on my donation", help: "Someone asks for your items", kinds: ["donation_claim_received"] },
      { label: "My claim", help: "The donor says yes or no", kinds: ["donation_claim_decision"] },
    ],
  },
  {
    label: "RxAds",
    app: "ad",
    icon: "bullhorn-outline",
    feature: "Ads",
    choices: [
      { label: "Ad decisions", help: "An admin approves your ad, or not", kinds: ["ads_status_decision"] },
      { label: "Comment on my ad", help: "Someone writes under it", kinds: ["ads_new_comment"] },
    ],
  },
  {
    label: "Community",
    icon: "account-group-outline",
    choices: [{ label: "Comment on my post", help: "Someone writes under it", kinds: ["posts_new_comment"] }],
  },
  {
    label: "RxLink",
    app: "link",
    icon: "pill",
    feature: "RxLink",
    choices: [
      { label: "Answer to my request", help: "We found it, or need to know more", kinds: ["rxlink_response_received"] },
      { label: "New RxLink request", help: "Someone looks for a medicine", kinds: ["rxlink_new_entry"], isForAdmins: true },
    ],
  },
  {
    label: "RxHelp and Formulary",
    icon: "lifebuoy",
    choices: [
      { label: "Answers to my questions", help: "A pharmacist or consultant replies", kinds: ["consult_response_received", "pharmacist_response_received"] },
      { label: "New questions and reports", help: "Someone waits for an admin", kinds: ["help_new_entry"], isForAdmins: true },
      { label: "Medicines I suggested", help: "An admin adds one, or not", kinds: ["formulary_request_decision"] },
    ],
  },
  {
    label: "Account",
    icon: "account-outline",
    choices: [
      { label: "Verification decisions", help: "Your documents are checked", kinds: ["kyc_decision"] },
      {
        label: "Facility membership",
        help: "You are added, or get an answer",
        kinds: [
          "facility_member_added",
          "facility_membership_decision",
          "facility_added_to_organization",
          "facility_organization_decision",
          "facility_creation_decision",
          "organization_creation_decision",
        ],
      },
      {
        label: "People who want to join",
        help: "For a facility or organization you run",
        kinds: ["facility_membership_request_received", "facility_organization_request_received"],
      },
      { label: "Change of owner", help: "Of a facility you run or asked for", kinds: ["ownership_transfer_decision", "ownership_transferred"] },
    ],
  },
];
