// The "mobile" data only accepts numbers that can receive a text. The default data
// can't tell a landline from a mobile, so landlines used to get through.
import { parsePhoneNumberFromString } from "libphonenumber-js/mobile";

export interface PhoneCheckResult {
  ok: boolean;
  // Normalized E.164 form, only present when ok is true.
  e164?: string;
  error?: string;
}

// Ghana-focused app — numbers without an explicit country code are
// assumed local. A number that already includes a country code (e.g.
// "+1..." for a diaspora user) is parsed as given, not forced into GH.
const DEFAULT_COUNTRY = "GH";

// The server checks again before it sends a code (supabase/functions/phone-verification).
export function checkPhoneNumber(raw: string): PhoneCheckResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Phone number is required" };

  const parsed = parsePhoneNumberFromString(trimmed, DEFAULT_COUNTRY);
  if (!parsed?.isValid()) {
    return { ok: false, error: "Enter a mobile number. It has to receive SMS or WhatsApp codes." };
  }

  return { ok: true, e164: parsed.number };
}

/** "024 412 3456", and with its country's code when it isn't from Ghana. As it was typed when it isn't a number we know. */
export function phoneText(phone: string): string {
  const parsed = parsePhoneNumberFromString(phone, DEFAULT_COUNTRY);
  if (!parsed) return phone;
  return parsed.country === DEFAULT_COUNTRY ? parsed.formatNational() : parsed.formatInternational();
}
