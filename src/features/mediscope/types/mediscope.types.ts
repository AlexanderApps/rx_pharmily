// MediScope is a single-product availability search — "does anyone have
// this?" — distinct from RxRFQs' multi-line, structured procurement flow.
// It shares RxRFQs' visibility and status-lifecycle concepts, but the
// product being searched for is just a string (with an optional photo),
// and a response is a simple availability/facility/cost/comment record
// rather than a full line-item quote.

export type MediscopeStatus =
  | "draft"
  | "published"
  | "fulfilled"
  | "closed"
  | "cancelled"
  | "expired";

export type MediscopeVisibilityScope = "All" | "Restricted";

export type MediscopeVisibilityRuleType =
  | "Region"
  | "Facility Type"
  | "Specific Facility";

export interface MediscopeVisibilityRule {
  // Unset on a rule that hasn't been saved yet (the add-rule sheet never
  // assigns one; the DB generates it on insert).
  id?: string;
  ruleType: MediscopeVisibilityRuleType;
  region?: string;
  facilityType?: string;
  facility?: string;
}

export interface MediscopeRequest {
  id: string;
  code: string;
  facility: string;
  facilityName: string;
  facilityLocation: string;
  // The product being searched for — a plain string, not a structured item.
  product: string;
  // True when the requester typed something that wasn't in the product
  // catalog rather than picking an existing entry — useful downstream for
  // spotting gaps in the catalog (frequently custom-typed products are
  // good formulary-request candidates).
  isCustomProduct: boolean;
  comment?: string;
  imageUrl?: string;
  status: MediscopeStatus;
  isActive: boolean;
  visibilityScope: MediscopeVisibilityScope;
  visibilityRules: MediscopeVisibilityRule[];
  submissionDeadline?: Date;
  createdAt: Date;
  createdBy: string;
  /** Sent by the facility's ERP connector rather than by a person. */
  fromErp: boolean;
  /**
   * The signed-in user may manage it: their own request, or one their
   * facility's ERP sent. Resolved when the row is loaded.
   */
  canManage: boolean;
  publishedAt?: Date;
  responseCount: number;
  fulfilledResponseId?: string;
  isRemoved: boolean;
  removedReason?: string;
  removedBy?: string;
  removedAt?: Date;
}

export interface MediscopeFormData {
  facility: string;
  product: string;
  isCustomProduct: boolean;
  comment?: string;
  imageUrl?: string;
  status: MediscopeStatus;
  isActive: boolean;
  visibilityScope: MediscopeVisibilityScope;
  visibilityRules: MediscopeVisibilityRule[];
  submissionDeadline?: Date;
}

export interface MediscopeCardData {
  id: string;
  code: string;
  product: string;
  facilityName: string;
  facilityLocation: string;
  status: MediscopeStatus;
  imageUrl?: string;
  createdAt: Date;
  submissionDeadline?: Date;
  responseCount: number;
  isOwner: boolean;
  isRemoved: boolean;
}

export type MediscopeAvailability = "full" | "partial";

// Deliberately simple compared to an RxRFQ response: no line items, no
// additional-cost breakdown — just what was asked for (availability,
// where, cost, and an optional note).
export interface MediscopeResponse {
  id: string;
  requestId: string;
  vendorFacility: string;
  availability: MediscopeAvailability;
  facilityWhereAvailable: string;
  cost: number;
  currency: string;
  comment?: string;
  createdAt: Date;
  createdBy: string;
  isRemoved: boolean;
  removedReason?: string;
  removedBy?: string;
  removedAt?: Date;
}

export interface MediscopeResponseFormData {
  requestId: string;
  vendorFacility: string;
  availability: MediscopeAvailability;
  facilityWhereAvailable: string;
  cost: number;
  currency: string;
  comment?: string;
}
