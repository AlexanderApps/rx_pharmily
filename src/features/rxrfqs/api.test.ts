import { isMine } from "@/features/auth/mine";
import {
  extendDeadline,
  setStatus,
  shownStatus,
  statusFilter,
  titleOf,
  toListItem,
  toQuote,
  toRecord,
} from "./api";
import { requestHtml } from "./utils/request-pdf";

const mockUpdate = jest.fn();
let mockRows: { id: string }[] = [{ id: "1" }];
jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      update: (values: object) => {
        mockUpdate(values);
        return { eq: () => ({ select: async () => ({ data: mockRows, error: null }) }) };
      },
    }),
  },
}));

beforeEach(() => {
  mockRows = [{ id: "1" }];
  mockUpdate.mockClear();
});

const row = {
  id: "1",
  code: "RFQ-0240",
  description: "Quarterly antibiotics restock",
  status: "published" as const,
  submission_deadline: "2999-01-04T17:00:00Z",
  created_at: "2026-12-26T10:00:00Z",
  is_removed: false,
  facility_id: "f1",
  facility: { name: "Ridgeview Pharmacy", location: "East Legon" },
  items: [{ count: 12 }],
};

describe("a request in the list", () => {
  it("is read with its facility and number of items", () => {
    expect(toListItem(row)).toMatchObject({
      title: "Quarterly antibiotics restock",
      itemCount: 12,
      quoteCount: 0,
      facilityName: "Ridgeview Pharmacy",
    });
    expect(toListItem({ ...row, quotes: [{ count: 4 }] }).quoteCount).toBe(4);
  });

  it("still shows when its facility can't be read", () => {
    expect(toListItem({ ...row, facility: null, items: [], description: "" })).toMatchObject({
      title: "RFQ-0240",
      itemCount: 0,
      facilityName: "Facility not available",
    });
  });

  it.each([
    ["published", "2026-12-25", "expired"],
    ["published", "2026-12-27", "published"],
    ["awarded", "2026-12-25", "awarded"],
    ["draft", "2026-12-25", "draft"],
  ] as const)("%s with a deadline on %s shows as %s", (status, deadline, shown) => {
    expect(shownStatus(status, deadline, Date.parse("2026-12-26T12:00:00Z"))).toBe(shown);
  });
});

describe("titleOf", () => {
  it("takes the first line, and cuts a long one at a word", () => {
    expect(titleOf("  Malaria stock\nFor the rainy season", "RFQ-1")).toBe("Malaria stock");
    const long = titleOf("word ".repeat(40), "RFQ-1");
    expect(long).toMatch(/word…$/);
    expect(long.length).toBeLessThanOrEqual(91);
    expect(titleOf("x".repeat(200), "RFQ-1")).toHaveLength(91);
  });
});

it("tells open and expired apart in the database", () => {
  const now = new Date("2026-12-26T12:00:00.000Z");
  expect(statusFilter(["draft", "published"], now)).toBe(
    'status.eq.draft,and(status.eq.published,submission_deadline.gt."2026-12-26T12:00:00.000Z")',
  );
  expect(statusFilter(["expired"], now)).toContain("submission_deadline.lte.");
});

it("belongs to whoever asked and to their colleagues", () => {
  const mine = { userId: "u1", facilityIds: ["f1"] };
  expect(isMine(mine, "u1", "f9")).toBe(true);
  expect(isMine(mine, "u2", "f1")).toBe(true);
  expect(isMine(mine, "u2", "f9")).toBe(false);
});

const record = toRecord({
  ...row,
  description: "Restock\nPlease quote <per box>",
  created_by: "u1",
  published_at: null,
  categories: null,
  terms_of_service: " Pay in 30 days ",
  comment: "",
  incoterms: "DDP",
  currency: "GHS",
  min_shelf_life_months: 12,
  strict_min_shelf_life: false,
  delivery_date: "2027-01-15",
  visibility_scope: "Restricted",
  awarded_vendor_id: null,
  award_date: null,
  removed_reason: null,
  items: [{ id: "i1", quantity: "120.00", uom: "Box", allow_alternatives: true, comment: null, product_id: "p1", product: null }],
  rules: [{ id: "r1", rule_type: "Region", region: "Ashanti", facility_type: null, facility_id: null, facility: null }],
});

it("reads the whole record", () => {
  expect(record).toMatchObject({
    title: "Restock",
    about: "Restock\nPlease quote <per box>",
    itemCount: 1,
    terms: "Pay in 30 days",
    rules: [{ value: "Ashanti" }],
  });
  expect(record.items[0]).toMatchObject({ name: "Medicine not in the catalog", quantity: 120 });
});

it("shows a quote of the previous app as sent, although it is stored as a draft", () => {
  const quote = { status: "draft", items: [], vendor: null } as unknown as Parameters<typeof toQuote>[0];
  expect(toQuote({ ...quote, submitted_at: "2026-12-26T10:00:00Z" }).status).toBe("submitted");
  expect(toQuote({ ...quote, submitted_at: null }).status).toBe("draft");
});

it("keeps quotes off a supplier's print, and never prints what someone typed as code", () => {
  const quote = toQuote({
    id: "q1",
    rxrfq_id: "1",
    created_by: "u2",
    vendor_facility_id: "f2",
    status: "submitted",
    currency: "GHS",
    grand_total: "1820.5",
    created_at: "2026-12-26",
    submitted_at: "2026-12-26T10:00:00Z",
    estimated_delivery_date: "2027-01-03",
    quote_valid_until: "2027-01-30",
    is_removed: null,
    vendor: { name: "Goldline Wholesale" },
    items: [{ count: 1 }],
  });
  expect(quote).toMatchObject({ total: 1820.5, request: null });
  expect(requestHtml(record, [quote])).toContain("Goldline Wholesale");
  expect(requestHtml(record)).not.toContain("Quotes (");
  expect(requestHtml(record)).toContain("&lt;per box&gt;");
});

describe("changing a request", () => {
  it("notes the first time it is published, and only that", async () => {
    await setStatus({ id: "1", publishedAt: null }, "published");
    expect(mockUpdate).toHaveBeenLastCalledWith({ status: "published", published_at: expect.any(String) });
    await setStatus({ id: "1", publishedAt: "2026-12-01" }, "published");
    expect(mockUpdate).toHaveBeenLastCalledWith({ status: "published" });
  });

  it("opens an expired request again, but never publishes a draft", async () => {
    const later = new Date("2027-01-10T17:00:00Z");
    await extendDeadline({ id: "1", status: "expired" }, later);
    expect(mockUpdate).toHaveBeenLastCalledWith({ submission_deadline: later.toISOString(), status: "published" });
    await extendDeadline({ id: "1", status: "draft" }, later);
    expect(mockUpdate).toHaveBeenLastCalledWith({ submission_deadline: later.toISOString() });
  });

  it("fails when the database quietly changed nothing", async () => {
    mockRows = [];
    await expect(setStatus({ id: "1", publishedAt: null }, "closed")).rejects.toMatchObject({ kind: "not-allowed" });
  });
});
