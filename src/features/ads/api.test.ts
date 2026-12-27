import { toAdPayment } from "@/features/auth/app-settings";
import { PartlySent } from "@/lib/change-rows";
import { queryClient } from "@/lib/query-client";
import { afterReaction, fetchAds, saveAd, shownStatus, toAd, toMyAd } from "./api";
import { websiteOf } from "@/shared/utils/website";
import { draftOf, needsFda, newDraft, whatIsMissing, withPlan, type Draft } from "./draft";
import { fetchLiveAds, inTurn } from "./live-ads";
import { footOf } from "./my-ad-foot";

type Row = Record<string, unknown>;
const mockCalls: [string, unknown?][] = [];
let mockFail: Record<string, string> = {};
let mockRows: (filters: string[]) => Row[] = () => [];

jest.mock("@/lib/supabase", () => {
  const request = (name: string, data: unknown, values?: unknown) => {
    const filters: string[] = [];
    if (!name.startsWith("read")) mockCalls.push([name, values]);
    const chain: Row = {
      then: (done: (value: unknown) => unknown) => {
        if (name.startsWith("read")) mockCalls.push([name, filters]);
        const answer = mockFail[name]
          ? { data: null, error: { message: mockFail[name] } }
          : { data: name.startsWith("read") ? mockRows(filters) : data, error: null };
        return Promise.resolve(answer).then(done);
      },
    };
    for (const step of ["eq", "in", "is", "gt", "gte", "lt", "lte", "or", "not", "order", "limit", "select", "abortSignal", "overrideTypes"])
      chain[step] = (...given: unknown[]) => {
        filters.push(`${step} ${given.map(String).join(" ")}`);
        return chain;
      };
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => ({
        select: () => request(`read ${table}`, []),
        insert: (row: Row) => request(`insert ${table}`, null, row),
        update: (values: Row) => request(`update ${table}`, [{ id: "x" }], values),
        upsert: (rows: Row[]) => request(`upsert ${table}`, null, rows),
        delete: () => request(`delete ${table}`, null),
      }),
    },
  };
});
const names = () => mockCalls.map(([name]) => name);
const signal = new AbortController().signal;

const row = {
  id: "a1",
  title: "Portable spirometer",
  category: "medical-device" as const,
  created_at: "2026-12-26T10:00:00Z",
  plan_id: "plan-30",
  plan_name: "30-Day Featured",
  plan_duration_days: 30,
  plan_price: "500.00",
  media: [
    { id: "m2", type: "image" as const, uri: "https://x.test/2.jpg", size_bytes: "10", width: null, height: null, duration_ms: null },
    { id: "m1", type: "image" as const, uri: "https://x.test/1.jpg", size_bytes: 10, width: 4, height: 3, duration_ms: null },
  ],
  status: "pending" as const,
  status_reason: null,
  expires_at: null,
  like_count: 1,
  comment_count: 2,
  text: " Fits in a drawer ",
  link_url: "example.com",
  fda_approval_id: "FDA-1",
  advertiser_id: "u1",
  dislike_count: 0,
  advertiser: { full_name: "Kojo Annan", profession: null, avatar_color: null, avatar_url: null },
  payment: { status: "pending" as const, reference: "AD1", amount_due: "500", currency: "GHS" },
};

beforeEach(() => {
  mockCalls.length = 0;
  mockFail = {};
  mockRows = () => [];
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterAll(() => queryClient.clear());

describe("where an ad stands", () => {
  const now = Date.parse("2026-12-27");
  it("splits waiting into paying and review", () => {
    expect(shownStatus("pending", "pending", null, now)).toBe("unpaid");
    expect(shownStatus("pending", "paid", null, now)).toBe("pending");
    expect(shownStatus("pending", "cancelled", null, now)).toBe("unpayable");
    expect(shownStatus("rejected", "pending", null, now)).toBe("rejected");
  });
  it("ends when the days are over, but only one that was showing", () => {
    expect(shownStatus("approved", "paid", "2026-12-26", now)).toBe("ended");
    expect(shownStatus("inactive", "paid", "2026-12-26", now)).toBe("ended");
    expect(shownStatus("approved", undefined, "2026-12-28", now)).toBe("approved");
    expect(shownStatus("banned", "paid", "2026-12-26", now)).toBe("banned");
  });
  it("says so under the card", () => {
    const ad = toMyAd(row);
    expect(footOf(ad)).toBe("Goes to review once you have paid");
    expect(footOf({ ...ad, status: "approved", endsAt: "2999-01-14T12:00:00Z" })).toBe("Until 14 Jan 2999 · 1 like, 2 comments");
    expect(footOf({ ...ad, status: "rejected", reason: "A digit is missing" })).toBe("A digit is missing");
  });
});

describe("reading", () => {
  it("keeps the photos in the order they were saved in", () => {
    const ad = toAd(row);
    expect(ad.media.map((one) => one.id)).toEqual(["m1", "m2"]);
    expect(ad).toMatchObject({ website: "https://example.com", isFeatured: true, payment: { amount: 500 }, text: "Fits in a drawer" });
    expect(ad.cover?.id).toBe("m1");
  });

  it("gives the featured ones first and goes on with the others", async () => {
    const many = (count: number, days: number, start = 0) =>
      Array.from({ length: count }, (_, i) => ({ ...row, id: `${days}-${start + i}`, plan_duration_days: days }));
    mockRows = (filters) =>
      filters.some((one) => one.startsWith("gte plan")) ? many(2, 30) : filters.some((one) => /^or .*created_at/.test(one)) ? many(1, 7, 30) : many(31, 7);
    const first = await fetchAds("", [], null, signal);
    expect(first.items).toHaveLength(32);
    expect(first.items[0].isFeatured).toBe(true);
    expect(first.next?.id).toBe("others:7-29");
    mockCalls.length = 0;
    const second = await fetchAds("", [], first.next, signal);
    expect(second).toMatchObject({ next: null, items: [{ id: "7-30" }] });
    // The mark is not sent to the database.
    expect(JSON.stringify(mockCalls)).not.toContain("others:");
    expect(names()).toEqual(["read ads"]);
  });
});

describe("on Home", () => {
  it("asks for every ad that is on air, with its words", async () => {
    mockRows = () => [row];
    mockCalls.length = 0;
    expect(await fetchLiveAds(signal)).toMatchObject([{ id: "a1", advertiser: "Kojo Annan", text: "Fits in a drawer", isFeatured: true }]);
    expect(JSON.stringify(mockCalls)).toContain("eq status approved");
    expect(JSON.stringify(mockCalls)).toContain("gt expires_at");
  });

  it("lets featured ads go first, and starts each group somewhere else", () => {
    const ads = ["f1", "o1", "o2", "f2", "o3"].map((id) => ({ id, isFeatured: id.startsWith("f") }));
    const ids = (start: number) => inTurn(ads, start).map(({ id }) => id);
    expect(ids(0)).toEqual(["f1", "f2", "o1", "o2", "o3"]);
    expect(ids(0.5)).toEqual(["f2", "f1", "o2", "o3", "o1"]);
    expect(ids(0.999)).toEqual(["f2", "f1", "o3", "o1", "o2"]);
  });
});

describe("writing", () => {
  const ready: Draft = { ...newDraft(), title: "Spirometer", text: "Small", category: "service" };

  it("says what is missing", () => {
    expect(whatIsMissing(ready)).toEqual({});
    expect(Object.keys(whatIsMissing(newDraft()))).toEqual(["title", "text", "category"]);
    expect(whatIsMissing({ ...ready, category: "medication" })).toHaveProperty("fdaNumber");
    expect(needsFda("equipment")).toBe(false);
    expect(whatIsMissing({ ...ready, website: "my shop" })).toHaveProperty("website");
  });

  it("only opens real web addresses", () => {
    expect(websiteOf("example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(websiteOf(" http://example.com ")).toBe("http://example.com");
    expect(websiteOf("example.com:8080")).toBe("https://example.com:8080");
    for (const bad of ["", "shop", "javascript:alert(1)", "mailto:a@b.co", "https://", "a b.com"]) expect(websiteOf(bad)).toBeNull();
  });

  it("asks for another payment when another plan is picked", () => {
    const next = withPlan("plan-7");
    expect(next.plan.price).toBe(150);
    expect(next.payment.id).not.toBe(ready.payment.id);
  });

  it("makes the payment first, then the ad, then its photos in order", async () => {
    const media = toAd(row).media;
    await saveAd({ ...ready, media: [media[1], media[0]] }, "me", true);
    expect(names()).toEqual(["insert payments", "insert ads", "upsert ad_media", "delete ad_media"]);
    expect(mockCalls[0][1]).toEqual({ ...ready.payment, amount_due: 500, currency: "GHS", initiated_by: "me" });
    expect(mockCalls[1][1]).toMatchObject({ status: "pending", payment_id: ready.payment.id, plan_id: "plan-30", fda_approval_id: null });
    expect((mockCalls[2][1] as Row[]).map((one) => [one.id, one.uri])).toEqual([
      ["m1", "https://x.test/2.jpg"],
      ["m2", "https://x.test/1.jpg"],
    ]);
  });

  it("finishes what arrived earlier, without a second payment", async () => {
    const twice = (table: string) => `duplicate key value violates unique constraint "${table}_pkey"`;
    mockFail = { "insert payments": twice("payments"), "insert ads": twice("ads") };
    await saveAd(ready, "me", true);
    expect(names()).toEqual(["insert payments", "insert ads", "update ads", "delete ad_media"]);
    mockFail = { "delete ad_media": "broken" };
    await expect(saveAd(ready, "me", false)).rejects.toBeInstanceOf(PartlySent);
  });

  it("sends a corrected one back to review and leaves its plan and payment alone", async () => {
    await saveAd({ ...draftOf(toAd({ ...row, status: "rejected" as never })), title: "Better" }, "me", false);
    expect(names()[0]).toBe("update ads");
    expect(mockCalls[0][1]).toMatchObject({ title: "Better", status: "pending", status_reason: null });
    expect(mockCalls[0][1]).not.toHaveProperty("payment_id");
    expect(mockCalls[0][1]).not.toHaveProperty("plan_id");
  });
});

it("counts a reaction at once, also when it is taken back or changed", () => {
  const ad = { likes: 5, dislikes: 1 };
  expect(afterReaction(ad, null, "like")).toEqual({ likes: 6, dislikes: 1, mine: "like" });
  expect(afterReaction(ad, "like", "like")).toEqual({ likes: 4, dislikes: 1, mine: null });
  expect(afterReaction(ad, "like", "dislike")).toEqual({ likes: 4, dislikes: 2, mine: "dislike" });
});

it("shows a number nobody can pay to until the real one is set", () => {
  expect(toAdPayment(undefined).number).toBe("000 000 0000");
  expect(toAdPayment({ number: "024 111 2222", name: "Alex" })).toEqual({ number: "024 111 2222", name: "Alex" });
});
