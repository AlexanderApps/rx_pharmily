// https://docs.prelude.so/verify/v2 — Prelude makes the code, sends it and checks it. Nothing about
// a code is kept here. Plain, so that it can be tested without a server
// (src/features/profile/prelude.test.ts).

const BASE = "https://api.prelude.dev/v2";

export interface Started {
  ok: boolean;
  /** For the log. */
  error?: string;
  /** For the person, when there is something they can do about it. */
  message?: string;
}

export interface Checked {
  ok: boolean;
  valid: boolean;
  error?: string;
}

const BAD_NUMBER = "This number can't get a code. Check that it's a mobile number.";
const TOO_MANY = "Too many codes were asked for. Wait a while and try again.";

const BLOCKED: Record<string, string> = {
  invalid_phone_line: BAD_NUMBER,
  invalid_phone_number: BAD_NUMBER,
  repeated_attempts: TOO_MANY,
};

const headers = (token: string) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });
const target = (phone: string) => ({ type: "phone_number", value: phone });

export async function startWithPrelude(token: string, phone: string): Promise<Started> {
  const response = await fetch(`${BASE}/verification`, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify({ target: target(phone) }),
  });
  if (!response.ok) {
    const error = `Prelude start failed: ${response.status} ${await response.text()}`;
    return { ok: false, error, message: response.status === 429 ? TOO_MANY : undefined };
  }
  // Prelude also answers 200 when it decided not to send anything.
  const { status, reason } = await response.json();
  if (status !== "blocked") return { ok: true };
  return { ok: false, error: `Prelude blocked it: ${reason ?? "no reason"}`, message: BLOCKED[reason] };
}

export async function checkWithPrelude(token: string, phone: string, code: string): Promise<Checked> {
  const response = await fetch(`${BASE}/verification/check`, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify({ target: target(phone), code }),
  });
  if (!response.ok) {
    return { ok: false, valid: false, error: `Prelude check failed: ${response.status} ${await response.text()}` };
  }
  const { status } = await response.json();
  if (status === "success") return { ok: true, valid: true };
  return {
    ok: true,
    valid: false,
    error: status === "expired_or_not_found" ? "That code has expired. Ask for a new one." : "That isn't the right code.",
  };
}
