import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { typeWords, type PlaceKind } from "@/features/facilities/place";
import { professionName } from "@/features/profile/words";
import { CHECKED_FIELDS } from "@/features/profile-updates/fields";
import type { SupportingDocument } from "@/features/profile-updates/types/profile-update.types";
import { AppError } from "@/lib/app-error";
import { mergePages, olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import type { Owner, PrivateBucket } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { changedWords, KINDS, kindsOf, ownWord, type RequestGroup, type RequestKind } from "./kinds";

export interface RequestItem {
  kind: RequestKind;
  id: string;
  title: string;
  note: string;
  status: string;
  /** When it was asked, or for one that was decided, when that was. */
  createdAt: string;
}

export const requestKeys = {
  list: (group: RequestGroup | null, isDone: boolean) => ["admin", "requests", "list", group, isDone],
  one: (kind: RequestKind, id: string) => ["admin", "requests", "one", kind, id],
};

export const requestHref = (kind?: RequestKind, id?: string) =>
  `/admin/facilities/record${kind && id ? `?kind=${kind}&id=${id}` : ""}` as Href;

interface Named {
  name: string;
}

interface Row {
  id: string;
  status: string;
  created_at: string;
  person: { full_name: string } | null;
  name?: string;
  region?: string | null;
  facility?: Named | null;
  organization?: Named | null;
  entity_type?: Owner["type"];
  entity_id?: string;
  changes?: Record<string, string | null>;
}

const OWN: Record<RequestKind, string> = {
  new_facility: "name, region",
  new_organization: "name, region",
  facility_member: "facility:facilities!facility_id(name)",
  organization_member: "organization:organizations!organization_id(name)",
  organization_facility: "facility:facilities!facility_id(name), organization:organizations!organization_id(name)",
  change: "entity_type, entity_id, changes",
  owner: "entity_type, entity_id",
};

/** Changes and owners only carry the id of what they are about. */
async function fetchPlaceNames(refs: { type?: string; id?: string | null }[], signal: AbortSignal): Promise<Map<string, string>> {
  const of = async (type: PlaceKind, table: string) => {
    const ids = [...new Set(refs.flatMap((ref) => (ref.type === type && ref.id ? [ref.id] : [])))];
    if (!ids.length) return [];
    return run<{ id: string; name: string }[]>(`${type} names`, supabase.from(table).select("id, name").in("id", ids).abortSignal(signal));
  };
  const rows = await Promise.all([of("facility", "facilities"), of("organization", "organizations")]);
  return new Map(rows.flat().map((row) => [row.id, row.name]));
}

export function toRequestItem(kind: RequestKind, row: Row, names: Map<string, string>): RequestItem {
  const person = row.person?.full_name ?? "Someone";
  const words = (): Pick<RequestItem, "title" | "note"> => {
    if (kind === "new_facility" || kind === "new_organization") {
      return { title: row.name ?? "", note: [row.region, `from ${person}`].filter(Boolean).join(" · ") };
    }
    if (kind === "facility_member") return { title: person, note: `Wants to join ${row.facility?.name ?? "a facility"}` };
    if (kind === "organization_member") return { title: person, note: `Wants to join ${row.organization?.name ?? "an organization"}` };
    if (kind === "organization_facility") {
      return { title: row.facility?.name ?? "A facility", note: `Wants to join ${row.organization?.name ?? "an organization"}` };
    }
    const type = row.entity_type ?? "user";
    const title = type === "user" ? person : (names.get(row.entity_id ?? "") ?? `${type === "facility" ? "Facility" : "Organization"} not here any more`);
    return { title, note: kind === "owner" ? `${person} asks for it` : changedWords(type, row.changes ?? {}) };
  };
  return { kind, id: row.id, status: row.status, createdAt: row.created_at, ...words() };
}

const baseQuery = (kind: RequestKind, date: string) =>
  supabase.from(KINDS[kind].table).select(`id, status, created_at:${date}, person:profiles!requested_by(full_name), ${OWN[kind]}`);

async function toItems(kind: RequestKind, rows: Row[], signal: AbortSignal) {
  const names = await fetchPlaceNames(rows.map((row) => ({ type: row.entity_type, id: row.entity_id })), signal);
  return (row: Row) => toRequestItem(kind, row, names);
}

const MOST = 100;

/** What waits, the longest first. */
async function fetchWaiting(kinds: RequestKind[], signal: AbortSignal): Promise<Page<RequestItem>> {
  const lists = await Promise.all(
    kinds.map(async (kind) => {
      let query = baseQuery(kind, "created_at").in("status", kind === "change" ? ["pending", "approved"] : ["pending"]);
      // The previous app left empty ones behind, which nobody can answer.
      if (kind === "owner") query = query.neq("reason", "");
      const rows = await run<Row[]>(kind, query.order("created_at").limit(MOST).abortSignal(signal).overrideTypes<Row[], { merge: false }>());
      return rows.map(await toItems(kind, rows, signal));
    }),
  );
  return { items: lists.flat().sort((a, b) => a.createdAt.localeCompare(b.createdAt)), next: null };
}

/** What was decided, the latest first. */
async function fetchDecided(kinds: RequestKind[], cursor: Cursor | null, signal: AbortSignal): Promise<Page<RequestItem>> {
  return mergePages(
    await Promise.all(
      kinds.map(async (kind) => {
        let query = baseQuery(kind, "reviewed_at")
          .in("status", kind === "change" ? ["merged", "rejected"] : ["approved", "rejected"])
          .not("reviewed_at", "is", null)
          .order("reviewed_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(PAGE_SIZE + 1);
        if (cursor) query = query.or(olderThan(cursor, "reviewed_at"));
        const rows = await run<Row[]>(`${kind} decided`, query.abortSignal(signal).overrideTypes<Row[], { merge: false }>());
        return toPage(rows, await toItems(kind, rows, signal));
      }),
    ),
  );
}

export const fetchRequests = (group: RequestGroup | null, isDone: boolean, cursor: Cursor | null, signal: AbortSignal) =>
  isDone ? fetchDecided(kindsOf(group), cursor, signal) : fetchWaiting(kindsOf(group), signal);

// --- One of them -----------------------------------------------------------------------

export interface Asker {
  id: string;
  name: string;
  color: string | null;
  imageUrl: string | null;
  profession: string;
  isVerified: boolean;
  joinedAt: string;
  facilities: string[];
}

interface PlaceRef {
  kind: PlaceKind;
  id: string;
  name: string;
}

/** What was sent about a new facility or organization. */
interface NewPlace {
  type: string;
  region: string;
  address: string;
  location: string;
  phone: string;
  email: string;
  registrationNumber: string;
  /** Ones that are here already and could be the same. */
  similar: (PlaceRef & { region: string | null })[];
}

export interface RequestCase {
  kind: RequestKind;
  id: string;
  title: string;
  status: string;
  sentAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  reason: string | null;
  asker: Asker;
  /** What it is about, or what an approved request made. Not for a change to someone's own profile. */
  place: PlaceRef | null;
  newPlace?: NewPlace;
  /** Which facility wants to join an organization. */
  facility?: PlaceRef | null;
  changes?: { key: string; label: string; before: string; after: string }[];
  /** Why someone asks to own it. */
  why?: string;
  owners?: { id: string; name: string; since: string | null }[];
  memberSince?: string | null;
  documents: (SupportingDocument & { bucket: PrivateBucket })[];
  earlier?: { id: string; name: string; status: string; at: string }[];
}

interface PersonRow {
  id: string;
  full_name: string;
  profession: string | null;
  kyc_status: string;
  avatar_color: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface CaseRow {
  id: string;
  status: string;
  requested_by: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  review_comment?: string | null;
  admin_comment?: string | null;
  person: PersonRow | null;
  // New places
  name?: string;
  type?: string[] | string;
  region?: string | null;
  address?: string | null;
  location?: string | null;
  headquarters_location?: string | null;
  phone?: string | null;
  email?: string | null;
  registration_number?: string | null;
  resulting_facility_id?: string | null;
  resulting_organization_id?: string | null;
  // Joining
  facility?: { id: string; name: string } | null;
  organization?: { id: string; name: string } | null;
  // Changes and owners
  entity_type?: Owner["type"];
  entity_id?: string;
  changes?: Record<string, string | null>;
  previous_values?: Record<string, string | null>;
  supporting_documents?: SupportingDocument[] | null;
  reason?: string;
}

/** What changes, in the order of the form. Names that only the database uses get their own words. */
export function toChanges(type: Owner["type"], changes: Record<string, string | null>, before: Record<string, string | null>) {
  const word = (key: string, value: string | null | undefined) => {
    const text = value?.trim() ?? "";
    if (key === "profession") return professionName(text);
    return key === "type" ? typeWords(text.split(/,\s*/).filter(Boolean)) : text;
  };
  return CHECKED_FIELDS[type]
    .filter(({ key }) => key in changes)
    .map(({ key, label }) => ({ key, label, before: word(key, before[key]), after: word(key, changes[key]) }));
}

async function fetchSimilar(kind: PlaceKind, name: string, number: string, ownId: string | null, signal: AbortSignal) {
  const word = ownWord(name);
  // Only letters and digits get this far, so nothing in a name can change the question.
  const filters = [...(word ? [`name.ilike.*${word}*`] : []), ...(/^[\w/ -]{4,}$/.test(number) ? [`registration_number.eq."${number}"`] : [])];
  if (!filters.length) return [];
  let query = supabase
    .rpc(kind === "facility" ? "visible_facilities" : "visible_organizations")
    .select("id, name, region")
    .or(filters.join(","))
    .is("deleted_at", null);
  if (ownId) query = query.neq("id", ownId);
  const rows = (await run<unknown>("similar places", query.limit(3).abortSignal(signal))) as { id: string; name: string; region: string | null }[];
  return rows.map((row) => ({ ...row, kind }));
}

async function fetchOwners(place: PlaceRef, askerId: string, signal: AbortSignal) {
  const { kind, id } = place;
  const rows = await run<{ user_id: string; role: string; joined_at: string; person: { full_name: string } | null }[]>(
    "who runs it",
    supabase
      .from(`${kind}_memberships`)
      .select("user_id, role, joined_at, person:profiles!user_id(full_name)")
      .eq(`${kind}_id`, id)
      .abortSignal(signal)
      .overrideTypes<{ user_id: string; role: string; joined_at: string; person: { full_name: string } | null }[], { merge: false }>(),
  );
  return {
    owners: rows
      .filter(({ role, user_id }) => role !== "Member" && user_id !== askerId)
      .map((row) => ({ id: row.user_id, name: row.person?.full_name ?? "Someone", since: row.joined_at })),
    memberSince: rows.find(({ user_id }) => user_id === askerId)?.joined_at ?? null,
  };
}

async function fetchEarlier(row: CaseRow, signal: AbortSignal) {
  const rows = await run<{ id: string; status: string; reviewed_at: string; person: { full_name: string } | null }[]>(
    "earlier requests",
    supabase
      .from("ownership_transfer_requests")
      .select("id, status, reviewed_at, person:profiles!requested_by(full_name)")
      .eq("entity_type", row.entity_type ?? "")
      .eq("entity_id", row.entity_id ?? "")
      .neq("id", row.id)
      .in("status", ["approved", "rejected"])
      .not("reviewed_at", "is", null)
      .order("reviewed_at", { ascending: false })
      .limit(5)
      .abortSignal(signal)
      .overrideTypes<{ id: string; status: string; reviewed_at: string; person: { full_name: string } | null }[], { merge: false }>(),
  );
  return rows.map((one) => ({ id: one.id, status: one.status, at: one.reviewed_at, name: one.person?.full_name ?? "Someone" }));
}

const CASE_OWN: Record<RequestKind, string> = {
  new_facility: "review_comment, name, type, region, address, location, phone, email, registration_number, resulting_facility_id",
  new_organization: "review_comment, name, type, region, headquarters_location, phone, email, registration_number, resulting_organization_id",
  facility_member: "review_comment, facility:facilities!facility_id(id, name)",
  organization_member: "review_comment, organization:organizations!organization_id(id, name)",
  organization_facility: "review_comment, facility:facilities!facility_id(id, name), organization:organizations!organization_id(id, name)",
  change: "review_comment, entity_type, entity_id, changes, previous_values, supporting_documents",
  owner: "admin_comment, entity_type, entity_id, reason, supporting_documents",
};

async function fetchRequest(kind: RequestKind, id: string, signal: AbortSignal): Promise<RequestCase> {
  const [row] = await run<CaseRow[]>(
    kind,
    supabase
      .from(KINDS[kind].table)
      .select(
        `id, status, requested_by, reviewed_by, reviewed_at, created_at, person:profiles!requested_by(id, full_name, profession, kyc_status, avatar_color, avatar_url, created_at), ${CASE_OWN[kind]}`,
      )
      .eq("id", id)
      .limit(1)
      .abortSignal(signal)
      .overrideTypes<CaseRow[], { merge: false }>(),
  );
  if (!row) throw new AppError("not-found", `${kind}: no such request`);

  const isNew = kind === "new_facility" || kind === "new_organization";
  const placeKind: PlaceKind = kind === "new_organization" || kind.startsWith("organization") ? "organization" : "facility";
  const madeId = row.resulting_facility_id ?? row.resulting_organization_id ?? null;
  const aboutPlace = row.entity_type && row.entity_type !== "user" ? { type: row.entity_type, id: row.entity_id } : null;

  const [memberships, reviewers, names, similar] = await Promise.all([
    run<{ facility: Named | null }[]>(
      "their facilities",
      supabase
        .from("facility_memberships")
        .select("facility:facilities!facility_id(name)")
        .eq("user_id", row.requested_by)
        .abortSignal(signal)
        .overrideTypes<{ facility: Named | null }[], { merge: false }>(),
    ),
    row.reviewed_by
      ? run<{ full_name: string }[]>("who decided", supabase.from("profiles").select("full_name").eq("id", row.reviewed_by).abortSignal(signal))
      : [],
    fetchPlaceNames(aboutPlace ? [aboutPlace] : [], signal),
    isNew ? fetchSimilar(placeKind, row.name ?? "", row.registration_number ?? "", madeId, signal) : [],
  ]);

  let place: PlaceRef | null = null;
  if (isNew) place = madeId ? { kind: placeKind, id: madeId, name: row.name ?? "" } : null;
  else if (aboutPlace?.id && names.has(aboutPlace.id)) {
    place = { kind: aboutPlace.type as PlaceKind, id: aboutPlace.id, name: names.get(aboutPlace.id) ?? "" };
  } else if (KINDS[kind].group === "joining") {
    const target = placeKind === "facility" ? row.facility : row.organization;
    place = target ? { kind: placeKind, ...target } : null;
  }
  const isOwner = kind === "owner";
  const [running, earlier] = isOwner && place ? await Promise.all([fetchOwners(place, row.requested_by, signal), fetchEarlier(row, signal)]) : [];

  const asker: Asker = {
    id: row.requested_by,
    name: row.person?.full_name ?? "Someone",
    color: row.person?.avatar_color ?? null,
    imageUrl: row.person?.avatar_url ?? null,
    profession: professionName(row.person?.profession ?? null),
    isVerified: row.person?.kyc_status === "verified",
    joinedAt: row.person?.created_at ?? row.created_at,
    facilities: memberships.flatMap(({ facility }) => facility?.name ?? []),
  };
  return {
    kind,
    id: row.id,
    title: toRequestItem(kind, { ...row, person: row.person }, names).title,
    status: row.status,
    sentAt: row.created_at,
    decidedAt: row.reviewed_at,
    decidedBy: reviewers[0]?.full_name ?? null,
    reason: row.review_comment ?? row.admin_comment ?? null,
    asker,
    place,
    newPlace: isNew
      ? {
          type: typeWords(Array.isArray(row.type) ? row.type : row.type ? [row.type] : []),
          region: row.region ?? "",
          address: row.address ?? "",
          location: row.location ?? row.headquarters_location ?? "",
          phone: row.phone ?? "",
          email: row.email ?? "",
          registrationNumber: row.registration_number ?? "",
          similar,
        }
      : undefined,
    facility: kind === "organization_facility" && row.facility ? { kind: "facility", ...row.facility } : null,
    changes: kind === "change" ? toChanges(row.entity_type ?? "user", row.changes ?? {}, row.previous_values ?? {}) : undefined,
    why: isOwner ? row.reason : undefined,
    owners: running?.owners,
    memberSince: running?.memberSince,
    documents: (row.supporting_documents ?? []).map((document) => ({
      ...document,
      bucket: isOwner ? "ownership-transfer-documents" : "profile-update-documents",
    })),
    earlier,
  };
}

export const useRequestCase = (kind: RequestKind | undefined, id: string | undefined) =>
  useQuery({
    queryKey: requestKeys.one(kind ?? "change", id ?? ""),
    queryFn: ({ signal }) => fetchRequest(kind!, id!, signal),
    enabled: !!kind && !!id,
  });

/** Each is saved as a whole on the server, which also tells the people it is about. */
export function decideRequest(kind: RequestKind, id: string, isApproved: boolean, note: string): Promise<unknown> {
  const answer = { p_request_id: id, p_is_approved: isApproved, p_reason: note || null };
  if (kind === "change") return run("decide change", supabase.rpc("decide_profile_update", answer));
  if (kind === "owner") return run("decide owner", supabase.rpc("decide_ownership", answer));
  if (kind === "new_facility" || kind === "new_organization") {
    return run("decide new place", supabase.rpc("decide_new_place", { p_kind: kind === "new_facility" ? "facility" : "organization", ...answer }));
  }
  return run("decide who joins", supabase.rpc("decide_join_request", { p_kind: kind, ...answer }));
}
