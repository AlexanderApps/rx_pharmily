import { useQuery } from "@tanstack/react-query";
import { APP_VERSION } from "@/lib/app-version";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { isOlderVersion } from "@/shared/utils/version";

interface SettingRow {
  key: string;
  value: unknown;
}

/** Where people send the money for an ad. */
export interface AdPayment {
  number: string;
  name: string;
}

// No real number starts like this, so nobody can pay to it by mistake.
const NO_NUMBER_YET: AdPayment = { number: "000 000 0000", name: "RxPharmily" };

export function toAdPayment(value: unknown): AdPayment {
  const { number, name } = (typeof value === "object" && value !== null ? value : {}) as Partial<AdPayment>;
  return number && name ? { number: String(number), name: String(name) } : NO_NUMBER_YET;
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
      adPayment: toAdPayment(settings.ad_payment),
      /** Off hides the stars everywhere. */
      hasRatings: settings.show_ratings !== false,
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
