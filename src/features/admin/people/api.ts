import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import type { AccountRole } from "@/features/auth/types/auth.types";
import { typeWords } from "@/features/facilities/place";
import type { KycStatus } from "@/features/profile/types/profile.types";
import { professionName, roleName } from "@/features/profile/words";
import { AppError } from "@/lib/app-error";
import { afterName, PAGE_SIZE, toNamePage, type NameCursor, type Page } from "@/lib/pages";
import type { Owner } from "@/lib/private-files";
import { run, runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { StatusWord } from "@/shared/ui/status-words";
import { searchPattern } from "@/shared/utils/search-text";

export type AccountType = Owner["type"];

export type Restriction = "none" | "suspended" | "banned";

/** A person, facility or organization, as the list shows it. */
export interface AccountItem extends Owner {
  name: string;
  color: string | null;
  imageUrl: string | null;
  /** "Pharmacist · yaw@example.com" */
  note: string;
  restriction: Restriction;
}

export interface HistoryItem {
  id: string;
  at: string;
  title: string;
  note: string;
}

export interface AccountCase extends AccountItem {
  /** "Pharmacist, verified" */
  what: string;
  createdAt: string;
  isVerified: boolean;
  facts: { label: string; value: string }[];
  /** What they did here. */
  counts: { label: string; count: number }[];
  /** The latest first. */
  history: HistoryItem[];
  until: string | null;
  reason: string | null;
  accountRole: AccountRole;
  roles: string[];
}

export const RESTRICTION_WORDS: Record<Restriction, StatusWord> = {
  none: { label: "No restrictions", tone: "green", icon: "check-circle-outline" },
  suspended: { label: "Suspended", tone: "amber", icon: "clock-alert-outline" },
  banned: { label: "Banned", tone: "red", icon: "cancel" },
};

export const peopleKeys = {
  list: (type: AccountType, search: string) => ["admin", "people", "list", type, search],
  one: ({ type, id }: Owner) => ["admin", "people", "one", type, id],
  rights: (id: string) => ["admin", "people", "rights", id],
};

const TYPES: AccountType[] = ["user", "facility", "organization"];
export const accountType = (value: string | undefined) => TYPES.find((type) => type === value);

export const accountHref = (owner?: Owner, tab?: "rights") =>
  `/admin/people/record${owner ? `?type=${owner.type}&id=${owner.id}${tab ? `&tab=${tab}` : ""}` : ""}` as Href;

interface BaseRow {
  id: string;
  name: string;
  email: string | null;
  is_banned: boolean;
  is_suspended: boolean;
  suspended_until: string | null;
}

interface PersonRow extends BaseRow {
  role: string;
  profession: string | null;
  account_role: AccountRole;
  avatar_color: string | null;
  avatar_url: string | null;
}

interface PlaceRow extends BaseRow {
  type: string[] | string;
  logo_url: string | null;
}

type Row = PersonRow | PlaceRow;

/** A suspension that is over counts no more, also before the server has tidied it up. */
export function restrictionOf(row: Pick<BaseRow, "is_banned" | "is_suspended" | "suspended_until">, now = Date.now()): Restriction {
  if (row.is_banned) return "banned";
  return row.is_suspended && row.suspended_until && new Date(row.suspended_until).getTime() > now ? "suspended" : "none";
}

const whatOf = (row: Row): string =>
  "account_role" in row
    ? row.account_role !== "user"
      ? row.account_role === "admin"
        ? "Admin"
        : "Superadmin"
      : professionName(row.profession) || roleName(row.role)
    : typeWords(Array.isArray(row.type) ? row.type : [row.type]);

export const toAccountItem = (type: AccountType, row: Row): AccountItem => ({
  type,
  id: row.id,
  name: row.name,
  ...("account_role" in row ? { color: row.avatar_color, imageUrl: row.avatar_url } : { color: null, imageUrl: row.logo_url }),
  note: [whatOf(row), row.email].filter(Boolean).join(" · "),
  restriction: restrictionOf(row),
});

const RESTRICTED = "email, is_banned, is_suspended, suspended_until";
const COLUMNS: Record<AccountType, string> = {
  user: `id, name:full_name, role, profession, account_role, avatar_color, avatar_url, ${RESTRICTED}`,
  facility: `id, name, type, logo_url, ${RESTRICTED}`,
  organization: `id, name, type, logo_url, ${RESTRICTED}`,
};

// The functions give an admin everything, which the tables themselves will stop doing.
const SOURCES: Record<AccountType, string> = { user: "admin_profiles", facility: "visible_facilities", organization: "visible_organizations" };

/** By name, those with this in their name or email. */
export async function fetchAccounts(type: AccountType, search: string, cursor: NameCursor | null, signal: AbortSignal): Promise<Page<AccountItem, NameCursor>> {
  const name = type === "user" ? "full_name" : "name";
  let query = supabase
    .rpc(SOURCES[type])
    .select(COLUMNS[type])
    .is("deleted_at", null)
    .order(name)
    .order("id")
    .limit(PAGE_SIZE + 1);
  // An ERPNext that is connected has an account too, but nobody signs in with it.
  if (type === "user") query = query.eq("is_connector", false);
  const pattern = searchPattern(search);
  if (pattern) query = query.or(`${name}.ilike."${pattern}",email.ilike."${pattern}"`);
  if (cursor) query = query.or(afterName(cursor, name));
  const rows = await run<Row[]>("accounts", query.abortSignal(signal).overrideTypes<Row[], { merge: false }>());
  return toNamePage(rows, (row) => toAccountItem(type, row));
}

interface CaseRow extends BaseRow {
  phone: string | null;
  phone_verified_at: string | null;
  region: string | null;
  created_at: string;
  kyc_status: KycStatus;
  kyc_reviewed_at: string | null;
  kyc_reviewed_by: string | null;
  moderation_reason: string | null;
}

type PersonCaseRow = CaseRow & PersonRow & { license_number: string | null; roles: string[] };
type PlaceCaseRow = CaseRow & PlaceRow & { registration_number: string | null; address: string | null; admin_user_id: string | null };

export interface ActionRow {
  id: string;
  action_type: "banned" | "unbanned" | "suspended" | "unsuspended" | "suspension_expired" | "verification_revoked";
  reason: string | null;
  expires_at: string | null;
  created_at: string;
  performer: { full_name: string } | null;
}

const DAY = 24 * 60 * 60_000;

function actionTitle({ action_type, created_at, expires_at }: ActionRow): string {
  if (action_type !== "suspended") {
    return { banned: "Banned", unbanned: "Ban lifted", unsuspended: "Suspension lifted", suspension_expired: "Suspension over", verification_revoked: "Verification withdrawn" }[action_type];
  }
  if (!expires_at) return "Suspended";
  const days = Math.max(1, Math.round((new Date(expires_at).getTime() - new Date(created_at).getTime()) / DAY));
  return `Suspended for ${days} ${days === 1 ? "day" : "days"}`;
}

export function toHistory(actions: ActionRow[], verified: { at: string | null; by: string | null } | null, createdAt: string, type: AccountType): HistoryItem[] {
  return [
    ...actions.map((row) => ({
      id: row.id,
      at: row.created_at,
      title: actionTitle(row),
      note: [row.reason, row.performer ? `by ${row.performer.full_name}` : null].filter(Boolean).join(" · "),
    })),
    ...(verified?.at ? [{ id: "verified", at: verified.at, title: "Verified", note: verified.by ? `by ${verified.by}` : "" }] : []),
    { id: "joined", at: createdAt, title: type === "user" ? "Joined" : "Added", note: "" },
  ].sort((a, b) => b.at.localeCompare(a.at));
}

const CASE = "phone, phone_verified_at, region, created_at, kyc_status, kyc_reviewed_at, kyc_reviewed_by, moderation_reason";

const COUNTED: Record<AccountType, { one: string; many: string; table: string; column: string }[]> = {
  user: [
    { one: "quote", many: "quotes", table: "rxrfq_responses", column: "created_by" },
    { one: "RxRFQ", many: "RxRFQs", table: "rxrfqs", column: "created_by" },
    { one: "donation", many: "donations", table: "donations", column: "created_by" },
    { one: "post", many: "posts", table: "posts", column: "author_id" },
  ],
  facility: [
    { one: "quote", many: "quotes", table: "rxrfq_responses", column: "vendor_facility_id" },
    { one: "RxRFQ", many: "RxRFQs", table: "rxrfqs", column: "facility_id" },
    { one: "donation", many: "donations", table: "donations", column: "facility_id" },
    { one: "search", many: "searches", table: "mediscope_requests", column: "facility_id" },
  ],
  organization: [{ one: "facility", many: "facilities", table: "facilities", column: "organization_id" }],
};

const countOf = (table: string, column: string, id: string, signal: AbortSignal) =>
  runCount(`count ${table}`, supabase.from(table).select("id", { count: "exact", head: true }).eq(column, id).abortSignal(signal));

async function fetchCase({ type, id }: Owner, signal: AbortSignal): Promise<AccountCase> {
  const columns = `${COLUMNS[type]}, ${CASE}, ${type === "user" ? "license_number, roles" : "registration_number, address, admin_user_id"}`;
  const [row, actions, memberships, ...counts] = await Promise.all([
    run<PersonCaseRow | PlaceCaseRow | null>(
      "account",
      supabase
        .rpc(SOURCES[type])
        .select(columns)
        .eq("id", id)
        .is("deleted_at", null)
        .abortSignal(signal)
        .maybeSingle()
        .overrideTypes<PersonCaseRow | PlaceCaseRow, { merge: false }>(),
    ),
    run<ActionRow[]>(
      "account history",
      supabase
        .from("account_moderation_actions")
        .select("id, action_type, reason, expires_at, created_at, performer:profiles!performed_by(full_name)")
        .eq("entity_type", type)
        .eq("entity_id", id)
        .order("created_at", { ascending: false })
        .limit(50)
        .abortSignal(signal)
        .overrideTypes<ActionRow[], { merge: false }>(),
    ),
    type === "user"
      ? run<{ facility: { name: string } | null }[]>(
          "their facilities",
          supabase
            .from("facility_memberships")
            .select("facility:facilities!facility_id(name)")
            .eq("user_id", id)
            .abortSignal(signal)
            .overrideTypes<{ facility: { name: string } | null }[], { merge: false }>(),
        )
      : Promise.resolve([]),
    ...COUNTED[type].map(async ({ one, many, table, column }) => {
      const count = await countOf(table, column, id, signal);
      return { label: count === 1 ? one : many, count };
    }),
  ]);
  if (!row) throw new AppError("not-found", "account: no such account");

  const ownerId = "admin_user_id" in row ? row.admin_user_id : null;
  const known = [row.kyc_reviewed_by, ownerId].filter((one): one is string => !!one);
  const people = known.length
    ? await run<{ id: string; full_name: string }[]>("names", supabase.from("profiles").select("id, full_name").in("id", known).abortSignal(signal))
    : [];
  const nameOf = (person: string | null) => people.find((one) => one.id === person)?.full_name ?? null;
  const isVerified = row.kyc_status === "verified";
  const phone = row.phone ? `${row.phone}${row.phone_verified_at ? ", confirmed" : ""}` : "";
  return {
    ...toAccountItem(type, row),
    what: `${whatOf(row)}, ${isVerified ? "verified" : "not verified"}`,
    createdAt: row.created_at,
    isVerified,
    facts: [
      { label: "Email", value: row.email ?? "" },
      { label: "Phone", value: phone },
      ...("roles" in row
        ? [
            { label: "Licence number", value: row.license_number ?? "" },
            { label: "Facility", value: memberships.flatMap(({ facility }) => facility?.name ?? []).join(", ") || "None" },
            { label: "Region", value: row.region ?? "" },
            { label: "Works as", value: roleName(row.role) },
          ]
        : [
            { label: "Registration number", value: row.registration_number ?? "" },
            { label: "Run by", value: nameOf(row.admin_user_id) ?? "" },
            { label: "Region", value: row.region ?? "" },
            { label: "Address", value: row.address ?? "" },
          ]),
    ],
    counts,
    history: toHistory(actions, isVerified ? { at: row.kyc_reviewed_at, by: nameOf(row.kyc_reviewed_by) } : null, row.created_at, type),
    until: row.suspended_until,
    reason: row.moderation_reason,
    accountRole: "roles" in row ? row.account_role : "user",
    roles: "roles" in row ? (row.roles ?? []) : [],
  };
}

export const useAccountCase = (owner: Owner | undefined) =>
  useQuery({
    queryKey: peopleKeys.one(owner ?? { type: "user", id: "" }),
    queryFn: ({ signal }) => fetchCase(owner!, signal),
    enabled: !!owner,
  });

/** Kept in the history, and told to whoever it is about. */
export const restrictAccount = ({ type, id }: Owner, action: "suspend" | "ban" | "lift" | "unverify", reason?: string, days?: number) =>
  run(`${action} account`, supabase.rpc("restrict_account", { p_type: type, p_id: id, p_action: action, p_reason: reason ?? null, p_days: days ?? null }));

// --- What they may do ------------------------------------------------------------------

export interface Override {
  key: string;
  isGranted: boolean;
  reason: string | null;
  by: string | null;
  at: string;
}

/** What was changed for this person alone. */
export const useOverrides = (userId: string | undefined) =>
  useQuery({
    queryKey: peopleKeys.rights(userId ?? ""),
    queryFn: async ({ signal }): Promise<Override[]> => {
      type OverrideRow = { permission_key: string; granted: boolean; reason: string | null; created_at: string; creator: { full_name: string } | null };
      const rows = await run<OverrideRow[]>(
        "rights of this person",
        supabase
          .from("user_permission_overrides")
          .select("permission_key, granted, reason, created_at, creator:profiles!created_by(full_name)")
          .eq("user_id", userId ?? "")
          .abortSignal(signal)
          .overrideTypes<OverrideRow[], { merge: false }>(),
      );
      return rows.map((row) => ({ key: row.permission_key, isGranted: row.granted, reason: row.reason, by: row.creator?.full_name ?? null, at: row.created_at }));
    },
    enabled: !!userId,
  });

/** Null for a right that goes back to what the role gives. */
export const saveRights = (userId: string, roles: string[], accountRole: AccountRole, changes: Record<string, boolean | null>, reason: string) =>
  run(
    "save rights",
    supabase.rpc("save_person_rights", { p_user_id: userId, p_roles: roles, p_account_role: accountRole, p_changes: changes, p_reason: reason || null }),
  );
