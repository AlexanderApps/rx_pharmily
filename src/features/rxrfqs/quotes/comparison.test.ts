import type { RxRfqItemLine } from "../api";
import { toQuoteRecord, type QuoteRecord } from "./api";
import { canAward, compareQuotes, costOf, gapOf, isFull, outcomeOf } from "./comparison";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const item = (id: string, quantity: number) => ({ id, quantity, name: id }) as RxRfqItemLine;
const items = [item("a", 40), item("b", 30)];

type Line = [id: string, rate: number, extra?: { quantity?: number; isAlternative?: boolean }];
const quote = (id: string, total: number, lines: Line[]): QuoteRecord =>
  ({
    id,
    total,
    status: "submitted",
    items: lines.map(([requestItemId, rate, extra]) => ({
      requestItemId,
      rate,
      quantity: items.find((one) => one.id === requestItemId)?.quantity,
      isAlternative: false,
      ...extra,
    })),
    costs: [],
  }) as unknown as QuoteRecord;

describe("compareQuotes", () => {
  const cheapButPartial = quote("partial", 100, [["a", 1]]);
  const dear = quote("dear", 900, [["a", 12], ["b", 14]]);
  const good = quote("good", 800, [["a", 13], ["b", 9]]);

  it("puts full quotes first, and the lowest of those on top", () => {
    const { quotes, lowestFullId } = compareQuotes(items, [cheapButPartial, dear, good]);
    expect(quotes.map((one) => one.id)).toEqual(["good", "dear", "partial"]);
    expect(lowestFullId).toBe("good");
  });

  it("marks the lowest price of each item", () => {
    const { rows } = compareQuotes(items, [cheapButPartial, dear, good]);
    const lowest = rows.map((row) => row.offers.filter((offer) => offer.isLowest).map((offer) => offer.quote.id));
    expect(lowest).toEqual([["partial"], ["good"]]);
    expect(rows[1].offers.find((offer) => offer.quote.id === "partial")?.item).toBeNull();
  });

  it("never calls an alternative or a part of the order the lowest", () => {
    const other = quote("other", 700, [["a", 1, { isAlternative: true }], ["b", 1, { quantity: 10 }]]);
    const { rows, lowestFullId } = compareQuotes(items, [other, dear, good]);
    expect(rows.map((row) => row.offers.find((offer) => offer.isLowest)?.quote.id)).toEqual(["dear", "good"]);
    expect(rows.map((row) => row.offers.find((offer) => offer.quote.id === "other")?.remark)).toEqual(["Alternative", "only 10"]);
    expect(isFull(other, items)).toBe(false);
    expect([other, cheapButPartial, good].map((one) => gapOf(one, items))).toEqual(["Not all quantities", "1 of 2 items", null]);
    expect(lowestFullId).toBe("good");
  });

  it("marks nothing when there is only one to look at", () => {
    const { rows, lowestFullId } = compareQuotes(items, [good]);
    expect(lowestFullId).toBeNull();
    expect(rows.some((row) => row.offers.some((offer) => offer.isLowest))).toBe(false);
  });

  it("marks both when two are as low", () => {
    const { rows } = compareQuotes(items, [good, quote("same", 850, [["a", 13], ["b", 20]])]);
    expect(rows[0].offers.filter((offer) => offer.isLowest)).toHaveLength(2);
  });
});

it("adds up delivery apart from the other costs", () => {
  const costs = [
    { type: "delivery", amount: 100 },
    { type: "delivery", amount: 50 },
    { type: "tax", amount: 7 },
  ];
  const one = { ...quote("q", 0, []), costs } as QuoteRecord;
  expect([costOf(one, "delivery"), costOf(one, "other")]).toEqual([150, 7]);
});

it("knows who won from the request, whatever the quotes say", () => {
  const request = { status: "awarded", awardedQuoteId: "w" } as const;
  expect(outcomeOf({ id: "w", status: "submitted" }, request)).toBe("accepted");
  expect(outcomeOf({ id: "x", status: "submitted" }, request)).toBe("rejected");
  expect(outcomeOf({ id: "x", status: "submitted" }, { status: "closed", awardedQuoteId: null })).toBe("submitted");
  expect(outcomeOf({ id: "x", status: "accepted" }, null)).toBe("accepted");
});

it("awards once, and never a request that is over", () => {
  const can = (["draft", "published", "expired", "closed", "awarded", "cancelled"] as const).filter((status) =>
    canAward({ status, isRemoved: false }),
  );
  expect(can).toEqual(["published", "expired", "closed"]);
  expect(canAward({ status: "published", isRemoved: true })).toBe(false);
});

it("reads the name a supplier gave an item, and amounts sent as text", () => {
  const record = toQuoteRecord({
    id: "q",
    items: [
      { id: "1", rfq_item_id: "a", quantity: "40.00", rate: "9.75", amount: "390.00", offered_alternative: true, alternative_product_details: " Amoxil ", comment: "", facility_item_name: "AMX", product: null },
    ],
    costs: [{ id: "c", cost_type: "delivery", description: "Delivery", amount: "15.50", is_required: false }],
    vendor: { name: "Goldline", location: null, kyc_status: "verified" },
    payment_terms: "",
    vendor_comment: null,
    total_items_amount: "390.00",
    grand_total: "405.50",
  } as unknown as Parameters<typeof toQuoteRecord>[0]);
  expect(record).toMatchObject({ isVerified: true, itemCount: 1, total: 405.5, itemsTotal: 390, note: "" });
  expect(record.items[0]).toMatchObject({ offer: "Amoxil", quantity: 40, rate: 9.75, note: null });
  expect(record.costs[0]).toMatchObject({ amount: 15.5, isRequired: false });
});
