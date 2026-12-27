export type ProfileUpdateEntityType = "user" | "facility" | "organization";
export type ProfileUpdateRequestStatus = "pending" | "approved" | "rejected" | "merged";
export type ProfileUpdateEventType = "submitted" | "approved" | "rejected" | "merged";

export interface SupportingDocument {
  name: string;
  uri: string;
}

export interface ProfileUpdateRequest {
  id: string;
  entityType: ProfileUpdateEntityType;
  entityId: string;
  requestedBy: string;
  // { fieldKey: newValue } — only the fields actually being changed.
  changes: Record<string, string | null>;
  // { fieldKey: oldValue }, captured at submission — a real diff for
  // the reviewer without reconstructing "what was this before" from a
  // row that may have moved on since.
  previousValues: Record<string, string | null>;
  supportingDocuments: SupportingDocument[];
  status: ProfileUpdateRequestStatus;
  reviewComment?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  mergedAt?: Date;
  createdAt: Date;
}

export interface ProfileUpdateRequestFormData {
  entityType: ProfileUpdateEntityType;
  entityId: string;
  changes: Record<string, string | null>;
  previousValues: Record<string, string | null>;
  supportingDocuments: SupportingDocument[];
}

// The audit trail — one row per state transition, kept separate from
// ProfileUpdateRequest's own (mutable) status columns. See the
// migration's own comment for why a request row alone can't serve as
// its own audit trail.
export interface ProfileUpdateAuditEvent {
  id: string;
  requestId: string;
  eventType: ProfileUpdateEventType;
  actorId: string;
  actorName: string;
  comment?: string;
  createdAt: Date;
}
