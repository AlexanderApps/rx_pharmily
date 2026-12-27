import { useQuery } from "@tanstack/react-query";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import type { Granted, Right } from "./rights";

export const roleKeys = { all: ["admin", "roles"], granted: ["admin", "roles", "granted"], features: ["admin", "roles", "features"], permissions: ["admin", "roles", "permissions"] };

function group(rows: { role: string; key: string }[]): Granted {
  const granted: Granted = {};
  for (const { role, key } of rows) (granted[role] ??= new Set()).add(key);
  return granted;
}

/** The permissions each role gives. */
export const useGranted = (enabled = true) =>
  useQuery({
    queryKey: roleKeys.granted,
    queryFn: async ({ signal }) =>
      group(
        await run<{ role: string; key: string }[]>(
          "rights of the roles",
          supabase.from("role_permissions").select("role, key:permission_key").eq("granted", true).abortSignal(signal),
        ),
      ),
    enabled,
  });

/** The parts of the app each role sees. */
export const useFeatures = () =>
  useQuery({
    queryKey: roleKeys.features,
    queryFn: async ({ signal }) =>
      group(
        await run<{ role: string; key: string }[]>(
          "features of the roles",
          supabase.from("role_features").select("role, key:feature").eq("granted", true).abortSignal(signal),
        ),
      ),
  });

export const usePermissions = () =>
  useQuery({
    queryKey: roleKeys.permissions,
    queryFn: ({ signal }) => run<{ key: string; description: string }[]>("permissions", supabase.from("permissions").select("key, description").order("key").abortSignal(signal)),
  });

export interface RoleChange {
  role: string;
  right: Right;
  isOn: boolean;
}

/** Saving the same again does no harm, so a second try after half of it arrived is fine. */
export async function saveRoleRights(changes: RoleChange[]): Promise<void> {
  const permissions = changes.filter(({ right }) => !right.hasNoPermission).map(({ role, right, isOn }) => ({ role, permission_key: right.key, granted: isOn }));
  const features = changes.flatMap(({ role, right, isOn }) => (right.feature ? [{ role, feature: right.feature, granted: isOn }] : []));
  if (features.length) await run("save features", supabase.from("role_features").upsert(features));
  if (permissions.length) await run("save permissions", supabase.from("role_permissions").upsert(permissions));
}
