import { canSee, hasProfessionalPages, isRestricted, toMe, type Me } from "./me";
import { nextHref, nextParam } from "./next-page";
import { authMessage } from "./session-store";

const PROFILE = {
  id: "u1",
  full_name: "Ama Boateng",
  email: "ama@example.com",
  profession: "Pharmacist",
  avatar_color: null,
  avatar_url: null,
  account_role: "superadmin" as const,
  kyc_status: "verified" as const,
  terms_accepted_at: "2026-01-01",
  is_banned: null,
  is_suspended: false,
  suspended_until: "2030-01-01",
  moderation_reason: null,
};

describe("the signed-in person", () => {
  it("is read from the profile, features and facilities", () => {
    const me = toMe(
      PROFILE,
      [
        { feature: "RxRFQ", granted: true },
        { feature: "Ads", granted: false },
      ],
      [
        { permission_key: "rxrfq.create", granted: true },
        { permission_key: "rxrfq.respond", granted: false },
      ],
      [
        { facilities: { id: "f2", name: "Tema Clinic" } },
        { facilities: null },
        { facilities: { id: "f1", name: "Aburi Pharmacy" } },
      ],
    );
    expect(me).toMatchObject({ isAdmin: true, features: ["RxRFQ"], permissions: ["rxrfq.create"] });
    expect(me.facilities.map((facility) => facility.name)).toEqual(["Aburi Pharmacy", "Tema Clinic"]);
    // An old end date without a suspension means nothing.
    expect(me.suspendedUntil).toBeNull();
  });

  it("is kept out while banned, or until a suspension ends", () => {
    const now = Date.parse("2026-12-26T12:00:00Z");
    expect(isRestricted({ isBanned: true, suspendedUntil: null }, now)).toBe(true);
    expect(isRestricted({ isBanned: false, suspendedUntil: "2026-12-27T00:00:00Z" }, now)).toBe(true);
    expect(isRestricted({ isBanned: false, suspendedUntil: "2026-12-26T00:00:00Z" }, now)).toBe(false);
    expect(isRestricted({ isBanned: false, suspendedUntil: null }, now)).toBe(false);
  });

  it.each([
    ["unverified", [], false, false],
    ["pending", [], true, true],
    ["rejected", [], true, true],
    ["verified", ["RxRFQ", "home_feed"], true, true],
    ["verified", ["home_feed"], false, true],
  ] as const)("%s with %j sees RxRFQs: %s, Community: %s", (verification, features, seesRfqs, seesCommunity) => {
    const me = { verification, features: [...features] as unknown as Me["features"] };
    expect(canSee(me, "RxRFQ")).toBe(seesRfqs);
    expect(hasProfessionalPages(me)).toBe(seesCommunity);
  });
});

describe("the page after signing in", () => {
  it("is the one they wanted", () => {
    expect(nextParam("/rfqs/record", { id: "12", rest: ["rfqs", "record"] })).toBe("/rfqs/record?id=12");
    expect(nextParam("/apps", {})).toBe("/apps");
    expect(nextParam("/", {})).toBeUndefined();
  });

  it.each([
    ["/rfqs/record?id=12", "/rfqs/record?id=12"],
    ["https://bad.example", "/"],
    ["//bad.example", "/"],
    ["/\\bad.example", "/"],
    [undefined, "/"],
  ])("%s leads to %s", (next, href) => {
    expect(nextHref(next)).toBe(href);
  });
});

it("says what went wrong in plain words", () => {
  expect(authMessage({ code: "invalid_credentials", message: "x" })).toBe("That email and password don't match.");
  expect(authMessage({ code: "otp_expired", message: "x" })).toMatch(/wrong or has expired/);
  expect(authMessage({ code: undefined, message: "Failed to fetch" })).toMatch(/offline/);
  expect(authMessage({ code: "unexpected_failure", message: "stack trace" })).not.toMatch(/stack/);
});
