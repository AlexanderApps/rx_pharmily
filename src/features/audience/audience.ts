/** RxRFQ, MediScope and donations limit who sees a record in the same way. */
export type AudienceScope = "All" | "Restricted";
export type AudienceRuleType = "Region" | "Facility Type" | "Specific Facility";

export interface AudienceRule {
  id: string;
  type: AudienceRuleType;
  /** The region, the kind of facility, or the name of the one facility. */
  value: string;
  facilityId: string | null;
}

export interface AudienceRow {
  id: string;
  rule_type: AudienceRuleType;
  region: string | null;
  facility_type: string | null;
  facility_id: string | null;
  facility: { name: string } | null;
}

export const AUDIENCE_COLUMNS = "id, rule_type, region, facility_type, facility_id, facility:facilities!facility_id(name)";

export const toAudienceRule = (row: AudienceRow): AudienceRule => ({
  id: row.id,
  type: row.rule_type,
  value: row.region ?? row.facility_type ?? row.facility?.name ?? "Facility not available",
  facilityId: row.facility_id,
});

/** The rules as the database keeps them, without the column of the record they belong to. */
export const audienceRows = (scope: AudienceScope, rules: AudienceRule[]) =>
  (scope === "Restricted" ? rules : []).map((rule) => ({
    id: rule.id,
    rule_type: rule.type,
    region: rule.type === "Region" ? rule.value : null,
    facility_type: rule.type === "Facility Type" ? rule.value : null,
    facility_id: rule.facilityId,
  }));

/** "Greater Accra, Wholesaler", or the word for everyone. */
export const audienceText = (scope: AudienceScope, rules: AudienceRule[], everyone: string) =>
  scope === "All" ? everyone : rules.map((rule) => rule.value).join(", ") || "Nobody yet";
