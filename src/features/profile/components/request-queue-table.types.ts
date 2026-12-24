import type { KycStatus } from "@/features/profile/types/profile.types";

export type RequestQueueStatus = "pending" | "approved" | "rejected";

/** One row of the admin Facility & Org requests queue. The screen maps each of
 *  its five request kinds onto this shape. */
export interface RequestQueueRow {
  id: string;
  title: string;
  subtitle: string;
  status: RequestQueueStatus;
  createdAt: Date;
  /** Only membership requests carry the requester's KYC status. */
  requesterKyc?: KycStatus;
}

export interface RequestQueueTableProps {
  rows: RequestQueueRow[];
  /** Column heading for the first column, e.g. "Facility" or "Requester". */
  titleLabel: string;
  onRowPress: (id: string) => void;
  /** Id of the request open in the side panel; its row is highlighted. */
  selectedId?: string | null;
  emptyMessage: string;
}
