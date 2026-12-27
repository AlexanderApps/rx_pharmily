import { APP_VERSION } from "@/lib/app-version";
import { isOlderVersion, isVersion } from "@/shared/utils/version";

export interface AdminSettings {
  hasTitles: boolean;
  hasStars: boolean;
  /** After how many days a MediScope search without a date closes. */
  days: number;
  /** Empty lets every version in. */
  oldest: string;
}

const EVERY_VERSION = "0.0.0";

export function toAdminSettings(values: Record<string, unknown>): AdminSettings {
  const oldest = values.minimum_app_version;
  return {
    hasTitles: values.show_user_title_in_brackets === true,
    hasStars: values.show_ratings !== false,
    days: Number(values.mediscope_default_deadline_days) || 30,
    oldest: typeof oldest === "string" && oldest !== EVERY_VERSION ? oldest : "",
  };
}

export const versionToSave = (typed: string) => typed.trim() || EVERY_VERSION;

export function daysError(typed: string): string | null {
  const days = Number(typed);
  return Number.isInteger(days) && days > 0 && days <= 365 ? null : "Type a whole number up to 365.";
}

export function versionError(typed: string, mine = APP_VERSION): string | null {
  const version = typed.trim();
  if (!version) return null;
  if (!isVersion(version)) return "Type it like 1.1.0.";
  // It would shut this copy out too, and with it the way to undo it.
  return isOlderVersion(mine, version) ? `You are on ${mine} yourself. It can't be newer than that.` : null;
}
