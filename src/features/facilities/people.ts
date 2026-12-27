import { useQuery, type QueryClient } from "@tanstack/react-query";
import { AppError } from "@/lib/app-error";
import { addRow, changeRow } from "@/lib/change-rows";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { newId } from "@/shared/utils/new-id";
import { placeKeys, refreshPlaces, type PlaceKind } from "./place";

/** Someone who belongs to a facility or organization. */
export interface PlacePerson {
  membershipId: string;
  userId: string;
  name: string;
  profession: string | null;
  color: string | null;
  imageUrl: string | null;
  runsIt: boolean;
  /** The account a facility's ERP signs in with. Only an admin links or unlinks it. */
  isErp: boolean;
  since: string;
}

interface PersonRef {
  full_name: string;
  profession: string | null;
  avatar_color: string | null;
  avatar_url: string | null;
  kyc_status: string;
  is_connector?: boolean | null;
}

export interface PlacePersonRow {
  id: string;
  user_id: string;
  role: string;
  joined_at: string;
  person: PersonRef | null;
}

/** Whoever runs it first, then the rest in the order they came, and the ERP last. */
export const toPeople = (rows: PlacePersonRow[]): PlacePerson[] =>
  rows
    .map((row) => ({
      membershipId: row.id,
      userId: row.user_id,
      name: row.person?.full_name ?? "Person not available",
      profession: row.person?.profession ?? null,
      color: row.person?.avatar_color ?? null,
      imageUrl: row.person?.avatar_url ?? null,
      runsIt: row.role === "Owner" || row.role === "Admin",
      isErp: !!row.person?.is_connector,
      since: row.joined_at,
    }))
    .sort(
      (a, b) =>
        Number(b.runsIt) - Number(a.runsIt) || Number(a.isErp) - Number(b.isErp) || a.since.localeCompare(b.since),
    );

/** Only people who belong to it can see who else does. */
export function usePlacePeople(kind: PlaceKind, id: string, isMember: boolean) {
  return useQuery({
    queryKey: placeKeys.people(kind, id),
    queryFn: async ({ signal }) =>
      toPeople(
        await run<PlacePersonRow[]>(
          `people of a ${kind}`,
          supabase
            .from(`${kind}_memberships`)
            .select(
              "id, user_id, role, joined_at, person:profiles!user_id(full_name, profession, avatar_color, avatar_url, kyc_status, is_connector)",
            )
            .eq(`${kind}_id`, id)
            .abortSignal(signal)
            .overrideTypes<PlacePersonRow[], { merge: false }>(),
        ),
      ),
    enabled: isMember,
  });
}

/** What the server calls each kind of request. */
type JoinKind = "facility_member" | "organization_member" | "organization_facility";

const JOIN_TABLES: Record<JoinKind, string> = {
  facility_member: "facility_membership_requests",
  organization_member: "organization_membership_requests",
  organization_facility: "facility_organization_requests",
};

/** A person or a facility that asks to join. */
export interface JoinRequest {
  id: string;
  kind: JoinKind;
  name: string;
  color: string | null;
  imageUrl: string | null;
  /** Who asked, to see their profile. */
  personId: string;
  person: string;
  profession: string | null;
  isVerified: boolean;
  sentAt: string;
}

interface JoinRow {
  id: string;
  requested_by: string;
  created_at: string;
  person: PersonRef | null;
  facility?: { name: string; logo_url: string | null; kyc_status: string } | null;
}

export function toJoinRequest(kind: JoinKind, row: JoinRow): JoinRequest {
  const person = row.person?.full_name ?? "Person not available";
  const facility = kind === "organization_facility" ? row.facility : null;
  return {
    id: row.id,
    kind,
    name: facility?.name ?? person,
    color: facility ? null : (row.person?.avatar_color ?? null),
    imageUrl: facility ? facility.logo_url : (row.person?.avatar_url ?? null),
    personId: row.requested_by,
    person,
    profession: row.person?.profession ?? null,
    isVerified: (facility ?? row.person)?.kyc_status === "verified",
    sentAt: row.created_at,
  };
}

async function fetchJoins(kind: JoinKind, placeId: string, signal: AbortSignal) {
  const isFacility = kind === "organization_facility";
  const person = "person:profiles!requested_by(full_name, profession, avatar_color, avatar_url, kyc_status)";
  const [rows, canDecide] = await Promise.all([
    run<JoinRow[]>(
      "requests to join",
      supabase
        .from(JOIN_TABLES[kind])
        .select(
          `id, requested_by, created_at, ${person}${isFacility ? ", facility:facilities!facility_id(name, logo_url, kyc_status)" : ""}`,
        )
        .eq(kind === "facility_member" ? "facility_id" : "organization_id", placeId)
        .eq("status", "pending")
        .order("created_at")
        .abortSignal(signal)
        .overrideTypes<JoinRow[], { merge: false }>(),
    ),
    // Who decides is the server's to say. Before it knows this question, only the admins do.
    run<boolean>("who decides", supabase.rpc("can_decide_join", { p_kind: kind, p_target: placeId }).abortSignal(signal)).catch(
      () => false,
    ),
  ]);
  return { items: rows.map((row) => toJoinRequest(kind, row)), canDecide };
}

export type Joins = Awaited<ReturnType<typeof fetchJoins>>;

/** For whoever runs it: people who ask to join, and for an organization the facilities. */
export function useJoinRequests(kind: PlaceKind, id: string, runsIt: boolean) {
  return useQuery({
    queryKey: placeKeys.requests(kind, id),
    queryFn: async ({ signal }) => {
      const [people, facilities] = await Promise.all([
        fetchJoins(kind === "facility" ? "facility_member" : "organization_member", id, signal),
        kind === "organization" ? fetchJoins("organization_facility", id, signal) : { items: [], canDecide: false },
      ]);
      return { people, facilities };
    },
    enabled: runsIt,
  });
}

/** With a no, the reason goes with the notification. */
export async function decideJoin(client: QueryClient, { id, kind }: JoinRequest, isApproved: boolean, reason = ""): Promise<void> {
  try {
    await run(
      "decide who joins",
      supabase.rpc("decide_join_request", {
        p_kind: kind,
        p_request_id: id,
        p_is_approved: isApproved,
        p_reason: reason.trim() || null,
      }),
    );
  } finally {
    // Also after a failure: someone else may have decided.
    await refreshPlaces(client);
  }
}

/** Taking someone out, or leaving. */
export async function endMembership(client: QueryClient, kind: PlaceKind, membershipId: string): Promise<void> {
  const gone = await run<{ id: string }[]>(
    "end membership",
    supabase.from(`${kind}_memberships`).delete().eq("id", membershipId).select("id"),
  );
  if (!gone.length) throw new AppError("not-allowed", "end membership: no row removed");
  await refreshPlaces(client);
}

/** The database keeps one open request to each. A second one is the first that already arrived. */
async function ask(table: string, row: Record<string, unknown>): Promise<void> {
  try {
    await addRow(table, "ask to join", { id: newId(), ...row });
  } catch (error) {
    if (!(error instanceof AppError && error.detail.includes("_one_pending"))) throw error;
  }
}

export async function askToJoin(client: QueryClient, kind: PlaceKind, placeId: string, userId: string): Promise<void> {
  await ask(`${kind}_membership_requests`, { [`${kind}_id`]: placeId, requested_by: userId });
  await refreshPlaces(client);
}

export async function askForFacility(client: QueryClient, facilityId: string, organizationId: string, userId: string) {
  await ask("facility_organization_requests", {
    facility_id: facilityId,
    organization_id: organizationId,
    requested_by: userId,
  });
  await refreshPlaces(client);
}

export async function takeBackRequest(client: QueryClient, kind: PlaceKind, requestId: string): Promise<void> {
  await run("take back request", supabase.from(`${kind}_membership_requests`).delete().eq("id", requestId));
  await refreshPlaces(client);
}

// --- Facilities in an organization -----------------------------------------------------

export interface OrganizationFacility {
  id: string;
  name: string;
  region: string | null;
  address: string | null;
  imageUrl: string | null;
}

export function useOrganizationFacilities(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...placeKeys.one("organization", id), "facilities"],
    queryFn: async ({ signal }): Promise<OrganizationFacility[]> => {
      const rows = await run<{ id: string; name: string; region: string | null; address: string | null; logo_url: string | null }[]>(
        "facilities of an organization",
        supabase
          .from("facilities")
          .select("id, name, region, address, logo_url")
          .eq("organization_id", id)
          .is("deleted_at", null)
          .order("name")
          .abortSignal(signal),
      );
      return rows.map(({ logo_url, ...row }) => ({ ...row, imageUrl: logo_url }));
    },
    enabled,
  });
}

/** The organization a facility asked to join, for its owner. */
export function useAskedOrganization(facilityId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...placeKeys.one("facility", facilityId), "asked"],
    queryFn: async ({ signal }) => {
      const rows = await run<{ created_at: string; organization: { id: string; name: string } | null }[]>(
        "asked organization",
        supabase
          .from("facility_organization_requests")
          .select("created_at, organization:organizations!organization_id(id, name)")
          .eq("facility_id", facilityId)
          .eq("status", "pending")
          .abortSignal(signal)
          .overrideTypes<{ created_at: string; organization: { id: string; name: string } | null }[], { merge: false }>(),
      );
      return rows.flatMap(({ created_at, organization }) => (organization ? [{ ...organization, sentAt: created_at }] : []));
    },
    enabled,
  });
}

/** By the facility's own owner, or by whoever runs the organization. */
export async function leaveOrganization(client: QueryClient, facilityId: string, isOwn: boolean): Promise<void> {
  if (isOwn) await changeRow("facilities", "leave organization", facilityId, { organization_id: null });
  else await run("take facility out", supabase.rpc("remove_facility_from_organization", { p_facility_id: facilityId }));
  await refreshPlaces(client);
}
