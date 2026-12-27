import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { queryClient } from "@/lib/query-client";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { Feature } from "@/shared/layout/nav";
import { useSessionStore } from "./session-store";
import { CURRENT_TERMS_VERSION, isAdminRole, isSuperadminRole, type AccountRole, type ProfileKycStatus } from "./types/auth.types";

/** The signed-in person, as far as the whole app needs to know them. Their profile page loads the rest. */
export interface Me {
  id: string;
  fullName: string;
  email: string;
  profession: string | null;
  color: string | null;
  imageUrl: string | null;
  isAdmin: boolean;
  /** Also decides about payments, roles and the app's settings. */
  isSuperadmin: boolean;
  verification: ProfileKycStatus;
  hasAcceptedTerms: boolean;
  isBanned: boolean;
  /** When a suspension ends, if there is one. */
  suspendedUntil: string | null;
  restrictionReason: string | null;
  /** The facilities they belong to, by name. */
  facilities: { id: string; name: string }[];
  /** Which sections they see. */
  features: Feature[];
  /** What they may do in them. */
  permissions: Permission[];
}

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  profession: string | null;
  avatar_color: string | null;
  avatar_url: string | null;
  account_role: AccountRole;
  kyc_status: ProfileKycStatus;
  terms_accepted_at: string | null;
  is_banned: boolean | null;
  is_suspended: boolean | null;
  suspended_until: string | null;
  moderation_reason: string | null;
}

/** The permissions this app asks about. The database has more, and checks them itself. */
export type Permission = "rxrfq.create" | "rxrfq.respond" | "mediscope.create" | "mediscope.respond" | "donations.create" | "donations.claim" | "jobs.post" | "jobs.apply" | "ads.create" | "posts.view" | "posts.create" | "posts.comment" | "posts.react" | "chat.use" | "print.export" | "formulary.request" | "rxlink.submit" | "help.ask_pharmacist" | "help.consult_request";

interface FeatureRow {
  feature: string;
  granted: boolean;
}

interface PermissionRow {
  permission_key: string;
  granted: boolean;
}

interface MembershipRow {
  facilities: { id: string; name: string } | null;
}

const COLUMNS =
  "id, full_name, email, profession, avatar_color, avatar_url, account_role, kyc_status, terms_accepted_at, is_banned, is_suspended, suspended_until, moderation_reason";

export function toMe(
  row: ProfileRow,
  features: FeatureRow[],
  permissions: PermissionRow[],
  memberships: MembershipRow[],
): Me {
  const facilities = memberships
    .flatMap((membership) => membership.facilities ?? [])
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    profession: row.profession,
    color: row.avatar_color,
    imageUrl: row.avatar_url,
    isAdmin: isAdminRole(row.account_role),
    isSuperadmin: isSuperadminRole(row.account_role),
    verification: row.kyc_status,
    hasAcceptedTerms: !!row.terms_accepted_at,
    isBanned: !!row.is_banned,
    suspendedUntil: row.is_suspended ? row.suspended_until : null,
    restrictionReason: row.moderation_reason,
    facilities,
    features: features.filter((entry) => entry.granted).map((entry) => entry.feature as Feature),
    permissions: permissions.filter((entry) => entry.granted).map((entry) => entry.permission_key as Permission),
  };
}

/** For the gate, which shows loading and failure and then hands the answer to every page. */
export function useMeQuery() {
  const userId = useSessionStore((state) => state.session?.user.id) ?? "";
  return useQuery({
    queryKey: ["me", userId],
    queryFn: async ({ signal }) => {
      const [profile, features, permissions, memberships] = await Promise.all([
        run<ProfileRow>(
          "my profile",
          supabase
            .rpc("my_profile")
            .select(COLUMNS)
            .abortSignal(signal)
            .single()
            .overrideTypes<ProfileRow, { merge: false }>(),
        ),
        run<FeatureRow[]>("my features", supabase.rpc("get_user_features", { p_user_id: userId }).abortSignal(signal)),
        run<PermissionRow[]>(
          "my permissions",
          supabase.rpc("get_user_permissions", { p_user_id: userId }).abortSignal(signal),
        ),
        run<MembershipRow[]>(
          "my facilities",
          supabase
            .from("facility_memberships")
            .select("facilities(id, name)")
            .eq("user_id", userId)
            .abortSignal(signal)
            .overrideTypes<MembershipRow[], { merge: false }>(),
        ),
      ]);
      return toMe(profile, features ?? [], permissions ?? [], memberships ?? []);
    },
    // Coming back to the app looks again, so a lifted suspension or a verification shows.
    refetchOnWindowFocus: "always",
    enabled: !!userId,
  });
}

const MeContext = createContext<Me | null>(null);
export const MeProvider = MeContext.Provider;

/** On every page behind the gate, where it is always there. */
export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("This page needs to be behind the sign-in gate.");
  return me;
}

/** Whether this person may do something. Buttons ask this; the database has the last word. */
export function can(me: Pick<Me, "permissions">, permission: Permission): boolean {
  return me.permissions.includes(permission);
}

/** A suspension that has ended doesn't count, even before the server has cleared it. */
export function isRestricted(me: Pick<Me, "isBanned" | "suspendedUntil">, now = Date.now()): boolean {
  return me.isBanned || (!!me.suspendedUntil && new Date(me.suspendedUntil).getTime() > now);
}

/** Verified professionals, and people whose documents are being looked at. */
export function hasProfessionalPages(me: Pick<Me, "features" | "verification">): boolean {
  return (
    (me.features as string[]).includes("home_feed") || me.verification === "pending" || me.verification === "rejected"
  );
}

/**
 * People waiting for verification see every section, so they know what they will get. The
 * section itself says that it needs verification.
 */
export function canSee(me: Pick<Me, "features" | "verification">, feature: Feature): boolean {
  return me.features.includes(feature) || me.verification === "pending" || me.verification === "rejected";
}

export async function acceptTerms(): Promise<void> {
  await run("accept terms", supabase.rpc("accept_terms", { p_version: CURRENT_TERMS_VERSION }));
  await queryClient.invalidateQueries({ queryKey: ["me"] });
}
