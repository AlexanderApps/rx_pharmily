import { CHECKED_FIELDS } from "@/features/profile-updates/fields";
import type { Owner } from "@/lib/private-files";
import type { TileTone } from "@/shared/ui/icon-tile";
import type { IconName } from "@/shared/ui/icon";

/** Everything about facilities, organizations and checked details that an admin decides. */
export type RequestKind =
  | "new_facility"
  | "new_organization"
  | "facility_member"
  | "organization_member"
  | "organization_facility"
  | "change"
  | "owner";

export type RequestGroup = "new" | "joining" | "change" | "owner";

interface KindInfo {
  group: RequestGroup;
  table: string;
  label: string;
  icon: IconName;
  tone: TileTone;
}

export const KINDS: Record<RequestKind, KindInfo> = {
  new_facility: { group: "new", table: "facility_creation_requests", label: "New facility", icon: "store-plus-outline", tone: "link" },
  new_organization: { group: "new", table: "organization_creation_requests", label: "New organization", icon: "domain-plus", tone: "link" },
  facility_member: { group: "joining", table: "facility_membership_requests", label: "Joining", icon: "account-plus-outline", tone: "blue" },
  organization_member: { group: "joining", table: "organization_membership_requests", label: "Joining", icon: "account-plus-outline", tone: "blue" },
  organization_facility: { group: "joining", table: "facility_organization_requests", label: "Joining", icon: "domain", tone: "blue" },
  change: { group: "change", table: "profile_update_requests", label: "Change", icon: "pencil-outline", tone: "amber" },
  owner: { group: "owner", table: "ownership_transfer_requests", label: "Owner", icon: "account-key-outline", tone: "purple" },
};

export const ALL_KINDS = Object.keys(KINDS) as RequestKind[];
export const kindsOf = (group: RequestGroup | null) => ALL_KINDS.filter((kind) => !group || KINDS[kind].group === group);
export const requestKind = (value: string | undefined) => ALL_KINDS.find((kind) => kind === value);

/** One made in the previous app and approved there, but not put in place, still waits. */
export const isWaiting = (kind: RequestKind, status: string) => status === "pending" || (kind === "change" && status === "approved");

/** "Licence number and address" */
export function changedWords(type: Owner["type"], changes: Record<string, unknown>): string {
  const labels = CHECKED_FIELDS[type].filter(({ key }) => key in changes).map(({ label }) => label);
  if (!labels.length) return "Nothing changed";
  const words = labels.map((label, index) => (index ? label[0].toLowerCase() + label.slice(1) : label));
  return words.length < 3 ? words.join(" and ") : `${words.slice(0, 2).join(", ")} and ${words.length - 2} more`;
}

// Words that say what a place is, and not which one.
const COMMON = /^(pharmacy|pharmacies|pharma|chemists?|hospital|clinic|medical|health|healthcare|centre|center|store|shop|limited|ltd|company|group|services|enterprise|ventures|the|and|new|ghana)$/i;

/** The word that tells a place from others, to look for one that is there already. */
export const ownWord = (name: string): string | null =>
  name
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !COMMON.test(word))
    .at(0) ?? null;
