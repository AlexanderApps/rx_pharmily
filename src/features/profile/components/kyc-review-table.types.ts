import type { KycEntityType, KycRecord, UserProfession } from "@/features/profile/types/profile.types";

/** One reviewable user, facility or organization. */
export interface KycReviewEntry {
  type: KycEntityType;
  id: string;
  label: string;
  /** "User" | "Facility" | "Organization" */
  sub: string;
  kyc: KycRecord;
  profession?: UserProfession;
}

/** Stable key for a row and for the ?selected= URL param. */
export const kycEntryKey = (e: Pick<KycReviewEntry, "type" | "id">) => `${e.type}:${e.id}`;

export interface KycReviewTableProps {
  entries: KycReviewEntry[];
  onRowPress: (key: string) => void;
  /** Key of the entry open in the side panel; its row is highlighted. */
  selectedKey?: string | null;
  emptyMessage: string;
}
