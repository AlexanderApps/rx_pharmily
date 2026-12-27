import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { typeWords } from "@/features/facilities/place";
import type { KycStatus } from "@/features/profile/types/profile.types";
import { roleName } from "@/features/profile/words";
import { AppError } from "@/lib/app-error";
import { mergePages, olderThan, PAGE_SIZE, toPage, type Cursor, type Page } from "@/lib/pages";
import type { Owner } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

export type KycView = "pending" | "verified" | "rejected";

/** Someone, or a facility or organization, whose documents an admin looks at. */
export interface KycItem extends Owner {
  name: string;
  color: string | null;
  imageUrl: string | null;
  /** "Pharmacist", or the kind of facility. */
  note: string;
  /** When it was sent, or for one that was decided, when that was. */
  createdAt: string;
}

export interface KycCase extends Omit<KycItem, "createdAt"> {
  status: KycStatus;
  sentAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  reason: string | null;
  phone: string;
  email: string;
  /** Of a person. */
  role: string | null;
  profession: string | null;
  facilities: string[];
  licenceNumber: string;
  region: string;
  /** Of a facility or organization. */
  address: string;
  ownerId: string | null;
  ownerName: string | null;
}

export const kycKeys = {
  list: (view: KycView) => ["admin", "kyc", "list", view],
  one: ({ type, id }: Owner) => ["admin", "kyc", "one", type, id],
};

const TYPES: Owner["type"][] = ["user", "facility", "organization"];
export const kycType = (value: string | undefined): Owner["type"] | undefined => TYPES.find((type) => type === value);
export const kycHref = (owner?: Owner) => `/admin/kyc/record${owner ? `?type=${owner.type}&id=${owner.id}` : ""}` as Href;

interface PersonRow {
  id: string;
  created_at: string;
  full_name: string;
  role: string;
  avatar_color: string | null;
  avatar_url: string | null;
}

interface PlaceRow {
  id: string;
  created_at: string;
  name: string;
  type: string[] | string;
  logo_url: string | null;
}

type Row = PersonRow | PlaceRow;

const typesOf = (type: string[] | string) => (Array.isArray(type) ? type : [type]);

export const toKycItem = (type: Owner["type"], row: Row): KycItem => ({
  type,
  id: row.id,
  createdAt: row.created_at,
  ...("full_name" in row
    ? { name: row.full_name, color: row.avatar_color, imageUrl: row.avatar_url, note: roleName(row.role) }
    : { name: row.name, color: null, imageUrl: row.logo_url, note: typeWords(typesOf(row.type)) }),
});

const PERSON = "id, full_name, role, avatar_color, avatar_url";
const PLACE = "id, name, type, logo_url";

// The functions give an admin everything, which the tables themselves will stop doing.
const SOURCES: Record<Owner["type"], string> = { user: "admin_profiles", facility: "visible_facilities", organization: "visible_organizations" };

const listOf = (type: Owner["type"], date: string) =>
  supabase.rpc(SOURCES[type]).select(`${type === "user" ? PERSON : PLACE}, created_at:${date}`);

// More than anyone gets through before the list is asked for again.
const MOST = 100;

/** Everyone who waits, the longest first. */
async function fetchWaiting(signal: AbortSignal): Promise<Page<KycItem>> {
  const lists = await Promise.all(
    TYPES.map(async (type) => {
      const query = listOf(type, "kyc_submitted_at").eq("kyc_status", "pending").is("deleted_at", null).order("kyc_submitted_at").limit(MOST);
      const rows = await run<Row[]>(`${type} to check`, query.abortSignal(signal).overrideTypes<Row[], { merge: false }>());
      return rows.map((row) => toKycItem(type, row));
    }),
  );
  return { items: lists.flat().sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "")), next: null };
}

/** What was decided, the latest first. */
async function fetchDecided(status: KycView, cursor: Cursor | null, signal: AbortSignal): Promise<Page<KycItem>> {
  return mergePages(
    await Promise.all(
      TYPES.map(async (type) => {
        let query = listOf(type, "kyc_reviewed_at")
          .eq("kyc_status", status)
          .is("deleted_at", null)
          .not("kyc_reviewed_at", "is", null)
          .order("kyc_reviewed_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(PAGE_SIZE + 1);
        if (cursor) query = query.or(olderThan(cursor, "kyc_reviewed_at"));
        const rows = await run<Row[]>(`${type} decided`, query.abortSignal(signal).overrideTypes<Row[], { merge: false }>());
        return toPage(rows, (row) => toKycItem(type, row));
      }),
    ),
  );
}

export const fetchKyc = (view: KycView, cursor: Cursor | null, signal: AbortSignal) =>
  view === "pending" ? fetchWaiting(signal) : fetchDecided(view, cursor, signal);

interface CaseRow {
  id: string;
  region: string | null;
  phone: string | null;
  email: string | null;
  kyc_status: KycStatus;
  kyc_submitted_at: string | null;
  kyc_reviewed_at: string | null;
  kyc_reviewed_by: string | null;
  kyc_rejection_reason: string | null;
}

interface PersonCaseRow extends CaseRow, Omit<PersonRow, "id" | "created_at"> {
  profession: string | null;
  license_number: string | null;
}

interface PlaceCaseRow extends CaseRow, Omit<PlaceRow, "id" | "created_at"> {
  registration_number: string | null;
  address: string | null;
  admin_user_id: string;
}

const CASE = "region, phone, email, kyc_status, kyc_submitted_at, kyc_reviewed_at, kyc_reviewed_by, kyc_rejection_reason";

export function toKycCase(type: Owner["type"], row: PersonCaseRow | PlaceCaseRow, names: Map<string, string>, facilities: string[] = []): KycCase {
  const { createdAt: _, ...item } = toKycItem(type, { ...row, created_at: "" });
  const person = "full_name" in row ? row : null;
  const place = "full_name" in row ? null : row;
  return {
    ...item,
    status: row.kyc_status,
    sentAt: row.kyc_submitted_at,
    decidedAt: row.kyc_reviewed_at,
    decidedBy: (row.kyc_reviewed_by && names.get(row.kyc_reviewed_by)) || null,
    reason: row.kyc_rejection_reason,
    phone: row.phone ?? "",
    email: row.email ?? "",
    role: person?.role ?? null,
    profession: person?.profession ?? null,
    facilities,
    licenceNumber: person?.license_number ?? place?.registration_number ?? "",
    region: row.region ?? "",
    address: place?.address ?? "",
    ownerId: place?.admin_user_id ?? null,
    ownerName: (place && names.get(place.admin_user_id)) || null,
  };
}

async function fetchNames(ids: (string | null)[], signal: AbortSignal): Promise<Map<string, string>> {
  const known = ids.filter((id): id is string => !!id);
  if (!known.length) return new Map();
  const rows = await run<{ id: string; full_name: string }[]>(
    "names",
    supabase.from("profiles").select("id, full_name").in("id", known).abortSignal(signal),
  );
  return new Map(rows.map((row) => [row.id, row.full_name]));
}

async function fetchCase({ type, id }: Owner, signal: AbortSignal): Promise<KycCase> {
  if (type === "user") {
    const [row, memberships] = await Promise.all([
      run<PersonCaseRow | null>(
        "person to check",
        supabase
          .rpc(SOURCES[type])
          .select(`${PERSON}, profession, license_number, ${CASE}`)
          .eq("id", id)
          .abortSignal(signal)
          .maybeSingle()
          .overrideTypes<PersonCaseRow, { merge: false }>(),
      ),
      run<{ facility: { name: string } | null }[]>(
        "their facilities",
        supabase
          .from("facility_memberships")
          .select("facility:facilities!facility_id(name)")
          .eq("user_id", id)
          .abortSignal(signal)
          .overrideTypes<{ facility: { name: string } | null }[], { merge: false }>(),
      ),
    ]);
    if (!row) throw new AppError("not-found", "person to check: no such person");
    return toKycCase(
      type,
      row,
      await fetchNames([row.kyc_reviewed_by], signal),
      memberships.flatMap(({ facility }) => facility?.name ?? []),
    );
  }
  const row = await run<PlaceCaseRow | null>(
    `${type} to check`,
    supabase
      .rpc(SOURCES[type])
      .select(`${PLACE}, registration_number, address, admin_user_id, ${CASE}`)
      .eq("id", id)
      .abortSignal(signal)
      .maybeSingle()
      .overrideTypes<PlaceCaseRow, { merge: false }>(),
  );
  if (!row) throw new AppError("not-found", `${type} to check: no such row`);
  return toKycCase(type, row, await fetchNames([row.admin_user_id, row.kyc_reviewed_by], signal));
}

export const useKycCase = (owner: Owner | undefined) =>
  useQuery({
    queryKey: kycKeys.one(owner ?? { type: "user", id: "" }),
    queryFn: ({ signal }) => fetchCase(owner!, signal),
    enabled: !!owner,
  });

/** Saved as a whole on the server, which also tells them. */
export const decideKyc = ({ type, id }: Owner, isApproved: boolean, reason: string, profession: string | null) =>
  run(
    "decide verification",
    supabase.rpc("decide_verification", {
      p_type: type,
      p_id: id,
      p_is_approved: isApproved,
      p_reason: reason || null,
      p_profession: isApproved ? profession : null,
    }),
  );
