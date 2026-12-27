import { PartlySent } from "@/lib/change-rows";
import {
  approveClaim,
  donationTitle,
  isAvailable,
  LeftNotSaved,
  NotEnough,
  saveDonation,
  sendClaim,
  toAvailable,
  toDonation,
  toItem,
  toMyClaim,
  toMyDonation,
  type Claim,
} from "./api";
import { newClaim, toSend, togglePick, whatIsMissing as missingClaim } from "./claim/claim-draft";
import { checksOf, draftOf, itemProblem, newDraft, newItem, whatIsMissing, withExpiry } from "./draft";
import { storedAs } from "./utils/donation-categories";
import { donationHtml } from "./utils/donation-pdf";

type Row = Record<string, unknown>;
const mockCalls: [string, unknown?][] = [];
let mockFail: Record<string, string> = {};
let mockDonation: Row = {};
let mockLeft: Row[] = [];
let mockUpdated: Record<string, Row[][]> = {};

jest.mock("@/lib/supabase", () => {
  const request = (name: string, data: unknown, values?: unknown) => {
    mockCalls.push([name, values]);
    const answer = mockFail[name] ? { data: null, error: { message: mockFail[name] } } : { data, error: null };
    const chain: Row = { then: (done: (value: unknown) => unknown) => Promise.resolve(answer).then(done) };
    for (const step of ["eq", "in", "is", "not", "select", "single", "overrideTypes"]) chain[step] = () => chain;
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => ({
        select: () => request(`read ${table}`, table === "donations" ? mockDonation : (mockLeft.shift() ?? { quantity: 40 })),
        insert: (row: Row) => request(`insert ${table}`, null, row),
        update: (values: Row) => request(`update ${table}`, mockUpdated[table]?.shift() ?? [{ id: "x" }], values),
        upsert: (rows: Row[]) => request(`upsert ${table}`, null, rows),
        delete: () => request(`delete ${table}`, null),
      }),
    },
  };
});
const names = () => mockCalls.map(([name]) => name);

const itemRow = (id: string, product: string, change: Row = {}) => ({
  id,
  product,
  quantity: "40.00",
  uom: "Box",
  batch: null,
  expiry_date: "2999-03-31",
  status: true,
  is_active: true,
  is_custom_product: false,
  ...change,
});
const donationRow = {
  id: "d1",
  code: "DON-0031",
  status: "opened" as const,
  created_at: "2026-12-24T10:00:00Z",
  is_removed: false,
  created_by: "u1",
  facility_id: "f1",
  categories: ["2", "Consumables"],
  comment: "Surplus <b>",
  terms_of_service: "",
  visibility_scope: "All" as const,
  removed_reason: null,
  facility: { name: "Volta Community Clinic", location: "Ho" },
  rules: [],
  items: [itemRow("i2", "ORS sachets", { expiry_date: "2999-06-30", uom: "Pack" }), itemRow("i1", "Amoxicillin")],
};
const claim: Claim = {
  id: "c1",
  donationId: "d1",
  createdBy: "u2",
  createdAt: "2026-12-26",
  facilityId: "f2",
  facilityName: "Aburi Pharmacy",
  facilityLocation: "Aburi",
  status: "pending",
  note: "",
  isRemoved: false,
  items: [{ id: "ci1", itemId: "i1", product: "Amoxicillin", quantity: 15, unit: "Box" }],
};

beforeEach(() => {
  mockCalls.length = 0;
  mockFail = {};
  mockDonation = donationRow;
  mockLeft = [];
  mockUpdated = {};
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("a donation", () => {
  const donation = toDonation(donationRow);

  it("lists what expires first on top, and is named after it", () => {
    expect(donation.items.map((item) => item.id)).toEqual(["i1", "i2"]);
    expect(donationTitle(donation)).toBe("Amoxicillin and 1 more");
    expect(donation.categories).toEqual(["Medications", "Consumables"]);
  });

  it("is named after what is left", () => {
    const [one, two] = donation.items;
    expect(donationTitle({ ...donation, items: [{ ...one, quantity: 0 }, two] })).toBe("ORS sachets");
    expect(donationTitle({ ...donation, items: [{ ...one, isActive: false }] })).toBe("Amoxicillin");
    expect(donationTitle({ ...donation, items: [] })).toBe("DON-0031");
  });

  it("has an item until the end of its last day", () => {
    const item = toItem(itemRow("i", "X", { expiry_date: "2026-12-27" }));
    expect(isAvailable(item, new Date("2026-12-27T23:00:00"))).toBe(true);
    expect(isAvailable(item, new Date("2026-12-28T00:30:00"))).toBe(false);
  });

  it("counts the claims that wait", () => {
    const claims = [{ status: "pending" as const }, { status: "approved" as const }, { status: "pending" as const }];
    expect(toMyDonation({ ...donationRow, claims })).toMatchObject({ waiting: 2, approved: 1 });
  });

  it("prints safely", () => expect(donationHtml(donation)).toContain("Surplus &lt;b&gt;"));
});

it("finds a category under its name and its old number", () => {
  expect(storedAs(["Medications", "Other"])).toEqual(["Medications", "2", "Other"]);
});

describe("searching", () => {
  it("shows only the product that was found, or all of a facility that was", () => {
    expect(toAvailable(donationRow, "ors").map((item) => item.id)).toEqual(["i2"]);
    expect(toAvailable(donationRow, "volta")).toHaveLength(2);
    expect(toAvailable(donationRow)).toHaveLength(2);
  });
});

describe("a claim", () => {
  const { items: left } = toDonation(donationRow);
  const facilities = [{ id: "f2" }];

  it("starts with the item that was opened, and asks how many", () => {
    const form = newClaim(facilities, "i1");
    expect(missingClaim(form, left).quantity).toHaveProperty("i1");
    expect(toSend(form, left)).toBeNull();
    const ready = { ...form, picked: { i1: { id: "ci1", quantity: 15 } } };
    expect(toSend(ready, left)?.items).toEqual([{ id: "ci1", itemId: "i1", product: "Amoxicillin", quantity: 15 }]);
    expect(missingClaim(togglePick(form, "i1"), left).items).toBeDefined();
  });

  it("is for what is still left, and leaves out what is gone", () => {
    const form = { ...newClaim(facilities), picked: { gone: { id: "x", quantity: 3 } } };
    expect(toSend(form, left)).toBeNull();
  });

  it("isn't sent when less is left by now, or when it was closed", async () => {
    const draft = { id: "c1", facilityId: "f2", note: "", items: [{ id: "ci1", itemId: "i1", product: "Amoxicillin", quantity: 41 }] };
    await expect(sendClaim(draft, "d1", "me")).rejects.toBeInstanceOf(NotEnough);
    mockDonation = { ...donationRow, status: "closed" };
    await expect(sendClaim({ ...draft, items: [{ ...draft.items[0], quantity: 1 }] }, "d1", "me")).rejects.toMatchObject({ kind: "not-found" });
    expect(names()).toEqual(["read donations", "read donations"]);
  });

  it("can be finished when its items didn't arrive", async () => {
    const draft = { id: "c1", facilityId: "f2", note: "", items: [{ id: "ci1", itemId: "i1", product: "Amoxicillin", quantity: 5 }] };
    mockFail = { "upsert donation_response_items": "broken" };
    await expect(sendClaim(draft, "d1", "me")).rejects.toBeInstanceOf(PartlySent);
    mockFail = { "insert donation_responses": 'duplicate key value violates unique constraint "donation_responses_pkey"' };
    await sendClaim(draft, "d1", "me");
    expect(names().slice(-2)).toEqual(["upsert donation_response_items", "delete donation_response_items"]);
  });

  it("still reads when its donation isn't shown any more", () => {
    const row = {
      id: "c1",
      donation_id: "d1",
      created_by: "u2",
      created_at: "2026-12-26",
      responder_facility_id: "f2",
      status: "approved" as const,
      comment: null,
      is_removed: false,
      facility: null,
      items: [{ id: "ci1", donation_item_id: "i1", product: "Amoxicillin", requested_quantity: "15.00", item: null }],
      donation: null,
    };
    expect(toMyClaim(row)).toMatchObject({ donation: null, items: [{ quantity: 15, unit: null }] });
  });
});

describe("approving", () => {
  it("says yes once, then takes it off what is left", async () => {
    await approveClaim(claim);
    expect(names()).toEqual(["read donations", "update donation_responses", "read donation_items", "update donation_items"]);
    expect(mockCalls.at(-1)?.[1]).toEqual({ quantity: 25, is_active: true });
  });

  it("switches an item off when nothing is left", async () => {
    mockLeft = [{ quantity: "15.00" }];
    await approveClaim(claim);
    expect(mockCalls.at(-1)?.[1]).toEqual({ quantity: 0, is_active: false });
  });

  it("reads again when someone else changed it meanwhile", async () => {
    mockLeft = [{ quantity: 40 }, { quantity: 20 }];
    mockUpdated = { donation_items: [[], [{ id: "i1" }]] };
    await approveClaim(claim);
    expect(mockCalls.at(-1)?.[1]).toEqual({ quantity: 5, is_active: true });
  });

  it("does nothing when it was answered already, or when there isn't enough", async () => {
    mockUpdated = { donation_responses: [[]] };
    await expect(approveClaim(claim)).rejects.toMatchObject({ kind: "not-allowed" });
    expect(names()).not.toContain("update donation_items");
    await expect(approveClaim({ ...claim, items: [{ ...claim.items[0], quantity: 99 }] })).rejects.toBeInstanceOf(NotEnough);
  });

  it("says so when what is left couldn't be saved", async () => {
    mockFail = { "update donation_items": "broken" };
    await expect(approveClaim(claim)).rejects.toBeInstanceOf(LeftNotSaved);
  });
});

describe("giving", () => {
  const today = new Date("2026-12-27T12:00:00");
  const item = { ...newItem("Amoxicillin", "Box", false, "i1"), quantity: 40, ...withExpiry("Mar 2999") };

  it("says what is wrong with an item", () => {
    expect(itemProblem(item, today)).toBeUndefined();
    expect(itemProblem({ ...item, quantity: null }, today)).toMatch(/quantity/);
    expect(itemProblem({ ...item, ...withExpiry("soon") }, today)).toMatch(/expiry/);
    expect(itemProblem({ ...item, ...withExpiry("Nov 2026") }, today)).toBe("Has expired");
  });

  it("says what is missing, and warns about what expires soon", () => {
    const draft = { ...newDraft([{ id: "f1" }]), items: [{ ...item, ...withExpiry("Mar 2027") }] };
    expect(Object.keys(whatIsMissing(draft, today))).toEqual(["categories"]);
    expect(whatIsMissing({ ...draft, items: [{ ...item, expires: null }] }, today).items).toBe(
      "Amoxicillin needs an expiry date, such as Mar 2027.",
    );
    expect(checksOf(draft, today).at(-1)).toEqual({ label: "Amoxicillin: 3 months left", state: "note" });
  });

  it("posts the donation, then its items, then who can see it", async () => {
    const rules = [{ id: "r1", type: "Region" as const, value: "Ashanti", facilityId: null }];
    await saveDonation({ ...newDraft([{ id: "f1" }]), items: [item], scope: "Restricted", rules }, null, "me");
    expect(names()).toEqual([
      "insert donations",
      "upsert donation_items",
      "upsert donation_visibility_rules",
      "delete donation_visibility_rules",
    ]);
    expect(mockCalls[0][1]).toMatchObject({ status: "opened", visibility_scope: "Restricted" });
  });

  it("writes only the items that changed, and never deletes one", async () => {
    const saved = draftOf(toDonation(donationRow));
    const [first, second] = saved.items;
    await saveDonation({ ...saved, items: [{ ...first, quantity: 30 }] }, saved, "me");
    expect(names()).toEqual([
      "update donations",
      "upsert donation_items",
      "update donation_items",
      "delete donation_visibility_rules",
    ]);
    expect(mockCalls[1][1]).toHaveLength(1);
    expect(mockCalls[2][1]).toEqual({ is_active: false });
    expect(second.id).toBe("i2");
  });
});
