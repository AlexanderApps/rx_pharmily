import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import type { KycStatus } from "@/features/profile/types/profile.types";
import { AppError } from "@/lib/app-error";
import type { Owner } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

/** A facility or an organization. They have nearly everything in common. */
export type PlaceKind = "facility" | "organization";

export interface Place {
  kind: PlaceKind;
  id: string;
  name: string;
  types: string[];
  /** Ghana Post GPS. */
  location: string;
  region: string;
  address: string;
  /** Empty when they keep it to themselves, or have none. The next two as well. */
  phone: string;
  email: string;
  registrationNumber: string;
  imageUrl: string | null;
  verification: KycStatus;
  sentAt: string | null;
  decidedAt: string | null;
  reason: string | null;
  showEmail: boolean;
  showPhone: boolean;
  isPhoneVerified: boolean;
  isPhoneApproved: boolean;
  rating: number;
  ratingCount: number;
  delivery: string[];
  insurance: string[];
  /** What a facility belongs to. */
  organization: { id: string; name: string; imageUrl: string | null } | null;
}

interface PlaceRow {
  id: string;
  name: string;
  type: string[] | string;
  location?: string | null;
  headquarters_location?: string | null;
  region: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  registration_number: string | null;
  logo_url: string | null;
  kyc_status: KycStatus;
  kyc_submitted_at: string | null;
  kyc_reviewed_at: string | null;
  kyc_rejection_reason: string | null;
  public_show_email: boolean;
  public_show_phone: boolean;
  phone_verified_at: string | null;
  phone_admin_approved: boolean | null;
  avg_rating: number | string | null;
  rating_count: number | null;
  delivery_options?: string[] | null;
  insurance_accepted?: string[] | null;
  organization?: { id: string; name: string; logo_url: string | null } | null;
}

const COLUMNS =
  "id, name, type, region, address, phone, email, registration_number, logo_url, kyc_status, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason, public_show_email, public_show_phone, phone_verified_at, phone_admin_approved, avg_rating, rating_count";

const OWN_COLUMNS: Record<PlaceKind, string> = {
  facility: `${COLUMNS}, location, delivery_options, insurance_accepted, organization:organizations!organization_id(id, name, logo_url)`,
  organization: `${COLUMNS}, headquarters_location`,
};

export const TABLES: Record<PlaceKind, "facilities" | "organizations"> = {
  facility: "facilities",
  organization: "organizations",
};

export const toPlace = (kind: PlaceKind, row: PlaceRow): Place => ({
  kind,
  id: row.id,
  name: row.name,
  types: Array.isArray(row.type) ? row.type : [row.type],
  location: row.location ?? row.headquarters_location ?? "",
  region: row.region ?? "",
  address: row.address ?? "",
  phone: row.phone ?? "",
  email: row.email ?? "",
  registrationNumber: row.registration_number ?? "",
  imageUrl: row.logo_url,
  verification: row.kyc_status,
  sentAt: row.kyc_submitted_at,
  decidedAt: row.kyc_reviewed_at,
  reason: row.kyc_rejection_reason,
  showEmail: row.public_show_email,
  showPhone: row.public_show_phone,
  isPhoneVerified: !!row.phone_verified_at,
  isPhoneApproved: !!row.phone_admin_approved,
  rating: Number(row.avg_rating ?? 0),
  ratingCount: row.rating_count ?? 0,
  delivery: row.delivery_options ?? [],
  insurance: row.insurance_accepted ?? [],
  organization: row.organization
    ? { id: row.organization.id, name: row.organization.name, imageUrl: row.organization.logo_url }
    : null,
});

export const ownerOf = ({ kind, id }: Pick<Place, "kind" | "id">): Owner => ({ type: kind, id });

export const placeKeys = {
  all: ["places"],
  mine: (userId: string) => ["places", "mine", userId],
  one: (kind: PlaceKind, id: string) => ["places", kind, id],
  people: (kind: PlaceKind, id: string) => ["places", kind, id, "people"],
  requests: (kind: PlaceKind, id: string) => ["places", kind, id, "requests"],
};

/** Someone joined, left or was let in: every list and count can be different now. Their own facilities are part of "me". */
export const refreshPlaces = (client: QueryClient) =>
  Promise.all([client.invalidateQueries({ queryKey: placeKeys.all }), client.invalidateQueries({ queryKey: ["me"] })]);

const placeQuery = (kind: PlaceKind, id: string) =>
  queryOptions({
    queryKey: placeKeys.one(kind, id),
    queryFn: async ({ signal }) => {
      // The function leaves out what this person may not see, such as a hidden phone number.
      const row = await run<PlaceRow | null>(
        kind,
        supabase
          .rpc(kind === "facility" ? "visible_facilities" : "visible_organizations")
          .select(OWN_COLUMNS[kind])
          .eq("id", id)
          .abortSignal(signal)
          .maybeSingle()
          .overrideTypes<PlaceRow, { merge: false }>(),
      );
      if (!row) throw new AppError("not-found", `${kind}: no such row`);
      return toPlace(kind, row);
    },
  });

export const usePlace = (kind: PlaceKind, id: string | undefined) =>
  useQuery({ ...placeQuery(kind, id ?? ""), enabled: !!id });

/** "Retail Pharmacy" is a name in the database. In a sentence it is a retail pharmacy. */
export const typeWords = (types: string[]): string => {
  const words = types.join(", ").toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : "";
};

/** "Retail pharmacy, Eastern" */
export const placeWords = (place: { types: string[]; region: string | null }): string =>
  [typeWords(place.types), place.region].filter(Boolean).join(", ");
