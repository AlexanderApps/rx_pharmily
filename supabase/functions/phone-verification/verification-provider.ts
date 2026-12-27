import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { checkWithPrelude, startWithPrelude } from "./prelude.ts";
import type { OtpCodeRow, PhoneVerificationEntityType } from "./types.ts";

// The abstraction this function is built around changed shape once
// Prelude entered the picture. The original design (see git history /
// the old sms-provider.ts) assumed every provider was a plain "send
// this text message" API — true for raw SMS APIs, but not true for
// Prelude (or Twilio Verify, for that matter): Prelude's Verify product
// generates its own OTP code, sends it, AND validates it against its
// own record — there's no way to hand it a pre-generated code and have
// it just deliver the text. So this interface now models "manage an
// entire verification," not "send a message" — each provider owns
// start() (generate + send, or delegate that fully to a managed
// provider) and check() (validate, against whichever system actually
// holds the code) as one unit.
//
// This is *why* the app's own OTP logic (rate limiting, attempt
// counting, ownership checks) stays in handlers.ts, deliberately
// outside any single provider: those concerns protect this app's own
// endpoint from abuse regardless of which provider is actually
// generating/validating the code, so they shouldn't have to be
// reimplemented inside every provider that gets added later.

export interface StartVerificationResult {
  ok: boolean;
  error?: string;
  // What to tell the person, when there is something they can do about it.
  message?: string;
  // Only ever populated by the dummy provider — see its own comment.
  devCode?: string;
}

export interface CheckVerificationResult {
  ok: boolean;
  // Distinct from `ok`: `ok: false` means the check request itself
  // failed (network/provider error); `ok: true, valid: false` means
  // the request succeeded and the code was simply wrong.
  valid: boolean;
  error?: string;
}

export interface VerificationProvider {
  start(phone: string): Promise<StartVerificationResult>;
  check(phone: string, code: string): Promise<CheckVerificationResult>;
}

// Self-contained: generates and stores its own code in phone_otp_codes,
// exactly like the app's own logic did before Prelude entered the
// picture — this is what lets local/dev testing work without any real
// provider account, same as before. Needs its own Supabase client since
// (unlike a real provider) it has to persist state between start() and
// check() itself.
export class DummyVerificationProvider implements VerificationProvider {
  constructor(
    private supabaseAdmin: SupabaseClient,
    private entityType: PhoneVerificationEntityType,
    private entityId: string,
  ) {}

  async start(phone: string): Promise<StartVerificationResult> {
    const code = generateCode();
    const codeHash = await hashCode(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error } = await this.supabaseAdmin.from("phone_otp_codes").insert({
      entity_type: this.entityType,
      entity_id: this.entityId,
      phone,
      code_hash: codeHash,
      max_attempts: 5,
      expires_at: expiresAt,
    });
    if (error) return { ok: false, error: error.message };

    console.log(`[verification-provider:dummy] would send to ${phone}: "Your verification code is ${code}."`);
    // The one deliberate exception to never returning the code — see
    // handlers.ts's own comment on why this is safe here specifically.
    return { ok: true, devCode: code };
  }

  async check(phone: string, code: string): Promise<CheckVerificationResult> {
    const { data: candidate, error: fetchError } = await this.supabaseAdmin
      .from("phone_otp_codes")
      .select("*")
      .eq("entity_type", this.entityType)
      .eq("entity_id", this.entityId)
      .is("consumed_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (fetchError) return { ok: false, valid: false, error: fetchError.message };
    const otpRow = candidate as OtpCodeRow | null;
    if (!otpRow) return { ok: true, valid: false, error: "No active verification code — request a new one" };
    if (otpRow.attempts >= otpRow.max_attempts) {
      return { ok: true, valid: false, error: "Too many incorrect attempts — request a new code" };
    }

    const providedHash = await hashCode(code.trim());
    if (providedHash !== otpRow.code_hash) {
      await this.supabaseAdmin
        .from("phone_otp_codes")
        .update({ attempts: otpRow.attempts + 1 })
        .eq("id", otpRow.id);
      const remaining = otpRow.max_attempts - (otpRow.attempts + 1);
      return {
        ok: true,
        valid: false,
        error: remaining > 0 ? `Incorrect code — ${remaining} attempt(s) left` : "Incorrect code — request a new one",
      };
    }

    await this.supabaseAdmin
      .from("phone_otp_codes")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", otpRow.id);
    return { ok: true, valid: true };
  }
}

// Prelude makes, sends and checks the code itself. See prelude.ts.
export class PreludeVerificationProvider implements VerificationProvider {
  constructor(private apiToken: string) {}

  start(phone: string): Promise<StartVerificationResult> {
    return startWithPrelude(this.apiToken, phone);
  }

  check(phone: string, code: string): Promise<CheckVerificationResult> {
    return checkWithPrelude(this.apiToken, phone, code);
  }
}

// A real provider was asked for but isn't set up. It must not fall back to the dummy one: that
// gives the code to whoever asks, so anyone could confirm any number.
class MissingProvider implements VerificationProvider {
  constructor(private reason: string) {}

  async start(): Promise<StartVerificationResult> {
    return { ok: false, error: this.reason };
  }

  async check(): Promise<CheckVerificationResult> {
    return { ok: false, valid: false, error: this.reason };
  }
}

function generateCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const code = bytes[0] % 1_000_000;
  return code.toString().padStart(6, "0");
}

async function hashCode(code: string): Promise<string> {
  const data = new TextEncoder().encode(code);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function getVerificationProvider(
  supabaseAdmin: SupabaseClient,
  entityType: PhoneVerificationEntityType,
  entityId: string,
): { provider: VerificationProvider; isDummy: boolean } {
  const providerName = (Deno.env.get("VERIFICATION_PROVIDER") ?? "dummy").toLowerCase();
  switch (providerName) {
    case "prelude": {
      const apiToken = Deno.env.get("PRELUDE_API_TOKEN");
      if (!apiToken) {
        return { provider: new MissingProvider("PRELUDE_API_TOKEN is not set"), isDummy: false };
      }
      return { provider: new PreludeVerificationProvider(apiToken), isDummy: false };
    }
    case "dummy":
      return { provider: new DummyVerificationProvider(supabaseAdmin, entityType, entityId), isDummy: true };
    default:
      return { provider: new MissingProvider(`unknown VERIFICATION_PROVIDER "${providerName}"`), isDummy: false };
  }
}
