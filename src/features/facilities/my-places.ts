import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { placeKeys, type PlaceKind } from "./place";

/** One this person belongs to. */
export interface MyPlace {
  kind: PlaceKind;
  id: string;
  name: string;
  imageUrl: string | null;
  /** The owner of a facility, or the admin of an organization. */
  runsIt: boolean;
  isVerified: boolean;
  membershipId: string;
  /** People and facilities that ask to join, for whoever runs it. */
  waiting: number;
}

/** Something that waits for someone else's answer, or didn't get a yes. */
export interface MyRequest {
  id: string;
  kind: PlaceKind;
  /** The one they asked to join. Null for a new one that isn't there yet. */
  placeId: string | null;
  name: string;
  sentAt: string;
  isRefused: boolean;
  reason: string | null;
}

export interface MyPlaces {
  places: MyPlace[];
  requests: MyRequest[];
}

interface PlaceRef {
  id: string;
  name: string;
  logo_url: string | null;
  kyc_status: string;
  deleted_at: string | null;
}

export interface MembershipRow {
  id: string;
  role: string;
  place: PlaceRef | null;
}

interface CreationRow {
  id: string;
  name: string;
  status: string;
  review_comment: string | null;
  created_at: string;
}

interface AskedRow {
  id: string;
  created_at: string;
  place: { id: string; name: string } | null;
}

/** A refusal is shown for this long. */
const REFUSED_DAYS = 30;
const DAY = 86_400_000;

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export const toMyPlaces = (kind: PlaceKind, rows: MembershipRow[], waitingFor: string[]): MyPlace[] =>
  rows
    .flatMap(({ id, role, place }) =>
      place && !place.deleted_at
        ? [
            {
              kind,
              id: place.id,
              name: place.name,
              imageUrl: place.logo_url,
              runsIt: role === "Owner" || role === "Admin",
              isVerified: place.kyc_status === "verified",
              membershipId: id,
              waiting: waitingFor.filter((one) => one === place.id).length,
            },
          ]
        : [],
    )
    .sort(byName);

export const toCreation = (kind: PlaceKind, row: CreationRow): MyRequest => ({
  id: row.id,
  kind,
  placeId: null,
  name: row.name,
  sentAt: row.created_at,
  isRefused: row.status === "rejected",
  reason: row.review_comment,
});

const toAsked = (kind: PlaceKind, { id, created_at, place }: AskedRow): MyRequest[] =>
  place ? [{ id, kind, placeId: place.id, name: place.name, sentAt: created_at, isRefused: false, reason: null }] : [];

async function fetchMemberships(kind: PlaceKind, userId: string, signal: AbortSignal): Promise<MembershipRow[]> {
  const table = kind === "facility" ? "facilities" : "organizations";
  return run<MembershipRow[]>(
    `my ${table}`,
    supabase
      .from(`${kind}_memberships`)
      .select(`id, role, place:${table}!${kind}_id(id, name, logo_url, kyc_status, deleted_at)`)
      .eq("user_id", userId)
      .abortSignal(signal)
      .overrideTypes<MembershipRow[], { merge: false }>(),
  );
}

async function fetchCreations(kind: PlaceKind, userId: string, signal: AbortSignal): Promise<MyRequest[]> {
  const since = new Date(Date.now() - REFUSED_DAYS * DAY).toISOString();
  const rows = await run<CreationRow[]>(
    `new ${kind} requests`,
    supabase
      .from(`${kind}_creation_requests`)
      .select("id, name, status, review_comment, created_at")
      .eq("requested_by", userId)
      .or(`status.eq.pending,and(status.eq.rejected,created_at.gte.${since})`)
      .order("created_at", { ascending: false })
      .abortSignal(signal),
  );
  return rows.map((row) => toCreation(kind, row));
}

async function fetchAsked(kind: PlaceKind, userId: string, signal: AbortSignal): Promise<MyRequest[]> {
  const table = kind === "facility" ? "facilities" : "organizations";
  const rows = await run<AskedRow[]>(
    `asked to join ${table}`,
    supabase
      .from(`${kind}_membership_requests`)
      .select(`id, created_at, place:${table}!${kind}_id(id, name)`)
      .eq("requested_by", userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .abortSignal(signal)
      .overrideTypes<AskedRow[], { merge: false }>(),
  );
  return rows.flatMap((row) => toAsked(kind, row));
}

/** Which of these places each waiting request is for. */
async function fetchWaiting(table: string, column: string, ids: string[], signal: AbortSignal): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await run<Record<string, string>[]>(
    `${table} waiting`,
    supabase.from(table).select(column).eq("status", "pending").in(column, ids).abortSignal(signal).overrideTypes<Record<string, string>[], { merge: false }>(),
  );
  return rows.map((row) => row[column]);
}

const runBy = (rows: MembershipRow[]) =>
  rows.flatMap(({ role, place }) => (place && (role === "Owner" || role === "Admin") ? [place.id] : []));

/** The facilities and organizations of this person, and what they are waiting for. */
export function useMyPlaces() {
  const { id: userId } = useMe();
  return useQuery({
    queryKey: placeKeys.mine(userId),
    queryFn: async ({ signal }): Promise<MyPlaces> => {
      const [facilities, organizations, ...requests] = await Promise.all([
        fetchMemberships("facility", userId, signal),
        fetchMemberships("organization", userId, signal),
        fetchCreations("facility", userId, signal),
        fetchCreations("organization", userId, signal),
        fetchAsked("facility", userId, signal),
        fetchAsked("organization", userId, signal),
      ]);
      const ownOrganizations = runBy(organizations);
      const [people, members, joining] = await Promise.all([
        fetchWaiting("facility_membership_requests", "facility_id", runBy(facilities), signal),
        fetchWaiting("organization_membership_requests", "organization_id", ownOrganizations, signal),
        fetchWaiting("facility_organization_requests", "organization_id", ownOrganizations, signal),
      ]);
      return {
        places: [
          ...toMyPlaces("facility", facilities, people),
          ...toMyPlaces("organization", organizations, [...members, ...joining]),
        ],
        requests: requests.flat(),
      };
    },
  });
}
