import { checkWithPrelude, startWithPrelude } from "../../../supabase/functions/phone-verification/prelude";

const answer = (status: number, body: object) => {
  globalThis.fetch = jest.fn(async () => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) })) as never;
};
const PHONE = "+233244123456";

it.each(["success", "retry", "challenged", "shadow_blocked"])("counts %s as sent", async (status) => {
  answer(200, { status });
  expect(await startWithPrelude("t", PHONE)).toEqual({ ok: true });
});

it("doesn't say a code is on its way when Prelude held it back", async () => {
  answer(200, { status: "blocked", reason: "invalid_phone_line" });
  expect(await startWithPrelude("t", PHONE)).toMatchObject({ ok: false, message: expect.stringContaining("mobile number") });
  answer(200, { status: "blocked", reason: "suspicious" });
  expect(await startWithPrelude("t", PHONE)).toMatchObject({ ok: false, message: undefined });
  answer(429, { code: "too_many_attempts" });
  expect(await startWithPrelude("t", PHONE)).toMatchObject({ ok: false, message: expect.stringContaining("Wait") });
});

it("only takes success for the right code", async () => {
  answer(200, { status: "success" });
  expect(await checkWithPrelude("t", PHONE, "123456")).toEqual({ ok: true, valid: true });
  for (const status of ["failure", "expired_or_not_found", "something_new"]) {
    answer(200, { status });
    expect(await checkWithPrelude("t", PHONE, "123456")).toMatchObject({ ok: true, valid: false });
  }
  answer(500, {});
  expect(await checkWithPrelude("t", PHONE, "123456")).toMatchObject({ ok: false, valid: false });
});
