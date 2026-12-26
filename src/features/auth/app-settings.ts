import { useQuery } from "@tanstack/react-query";
import { APP_VERSION } from "@/lib/app-version";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { isOlderVersion } from "@/shared/utils/version";

interface SettingRow {
  key: string;
  value: unknown;
}

/** What a superadmin sets for everyone. A missing setting falls back to the same value the database starts with. */
export function useAppSettings(enabled = true) {
  return useQuery({
    queryKey: ["app-settings"],
    queryFn: async ({ signal }) => {
      const rows = await run<SettingRow[]>("app settings", supabase.from("app_settings").select("key, value").abortSignal(signal));
      return Object.fromEntries(rows.map((row) => [row.key, row.value]));
    },
    staleTime: 10 * 60_000,
    refetchInterval: 60 * 60_000,
    enabled,
    select: (settings) => ({
      minimumVersion: typeof settings.minimum_app_version === "string" ? settings.minimum_app_version : "0.0.0",
    }),
  });
}

/** This copy is too old to use. False while unknown, so a failed request locks nobody out. */
export function useNeedsUpdate(enabled: boolean) {
  const settings = useAppSettings(enabled);
  const minimum = settings.data?.minimumVersion ?? "0.0.0";
  return { needsUpdate: isOlderVersion(APP_VERSION, minimum), minimum, check: settings.refetch };
}
