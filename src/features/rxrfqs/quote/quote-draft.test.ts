import type { PriceLine } from "@/features/price-lists/api";
import type { RxRfqRecord } from "../api";
import { suggestPriceLines, type PriceSuggestion } from "../utils/suggest-price-lines";
import {
  changeFacility,
  choicesOf,
  fillIn,
  matchRequest,
  newQuote,
  pick,
  stateOf,
  sureOne,
  totalsOf,
  typePrice,
  whatIsMissing,
  type QuoteDraft,
} from "./quote-draft";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const now = new Date(2026, 11, 26, 12);
const item = (id: string, name: string, quantity: number, unit: string, allowsAlternatives = true) => ({
  id,
  medicineId: `m-${id}`,
  name,
  quantity,
  unit,
  allowsAlternatives,
  comment: null,
});
const request = {
  id: "r",
  deadline: new Date(2026, 11, 30, 17).toISOString(),
  deliveryDate: new Date(2027, 0, 15).toISOString(),
  incoterms: "DDP",
  items: [item("a", "Amoxicillin 500 mg caps", 120, "Box of 100"), item("b", "Clarithromycin 500 mg tabs", 40, "Box of 14")],
} as RxRfqRecord;

const line = (product: string, rate: number, extra: Partial<PriceLine> = {}): PriceLine => ({ id: product, product, rate, ...extra });
const suggest = (which: 0 | 1, lines: PriceLine[], remembered?: Set<string>) =>
  suggestPriceLines({
    product: { id: "", name: request.items[which].name, genericName: which ? "Clarithromycin" : "Amoxicillin" },
    rfqUom: request.items[which].unit,
    allowAlternatives: true,
    templates: [{ title: "", items: lines }],
    remembered,
  });

const start = () => newQuote(request, ["f1"], now);
const withLine = (draft: QuoteDraft, index: number, change: Partial<QuoteDraft["lines"][0]>): QuoteDraft => ({
  ...draft,
  lines: draft.lines.map((one, at) => (at === index ? { ...one, ...change } : one)),
});

describe("a new quote", () => {
  it("starts with what they asked for", () => {
    const draft = start();
    expect(draft).toMatchObject({ facilityId: "f1", incoterms: "DDP", deliveryDate: request.deliveryDate });
    expect(draft.lines.map((one) => [one.quantity, stateOf(one)])).toEqual([[120, "left"], [40, "left"]]);
    expect(new Date(draft.validUntil).getDate()).toBe(13);
    expect(newQuote(request, ["f1", "f2"], now).facilityId).toBeNull();
  });

  it("doesn't promise a delivery day that has passed", () => {
    const late = newQuote({ ...request, deliveryDate: "2026-12-01T00:00:00Z" }, ["f1"], now);
    expect(new Date(late.deliveryDate) > now).toBe(true);
  });
});

describe("totals", () => {
  it("adds up what is priced, without the drift of decimals", () => {
    let draft = withLine(start(), 0, { price: "0.10", quantity: 3 });
    draft = { ...draft, costs: [{ id: "c", type: "delivery", label: "Delivery", amount: 150.2, isRequired: true }, { id: "d", type: "insurance", label: "Insurance", amount: 10, isRequired: false }] };
    expect(totalsOf(draft)).toEqual({ priced: 1, left: 1, items: 0.3, required: 150.2, optional: 10, grand: 160.5 });
  });

  it.each([
    [{ price: "38" }, "priced"],
    [{ price: "1,038.50" }, "priced"],
    [{ price: "0" }, "left"],
    [{ price: "abc" }, "left"],
    [{ price: "38", quantity: null }, "left"],
    [{ price: "38", isSkipped: true }, "skipped"],
  ])("%p is %s", (change, state) => {
    expect(stateOf(withLine(start(), 0, change).lines[0])).toBe(state);
  });
});

describe("filling in from the price list", () => {
  it("fills in the one that is certain", () => {
    const [best] = suggest(0, [line("Amoxicillin 500mg caps", 38, { unit: "Box of 100" })]);
    expect(sureOne([best])?.ratePerRfqUnit).toBe(38);
  });

  it("asks when two are as likely, until one was chosen before", () => {
    const lines = [line("Clarithromycin 500mg tabs", 52, { unit: "Box", packSize: 14, itemCode: "K" }), line("Clarithromycin 500mg tablets", 39.5, { unit: "Box", packSize: 14, itemCode: "G" })];
    expect(sureOne(suggest(1, lines))).toBeNull();
    expect(sureOne(suggest(1, lines, new Set(["G"])))?.line.itemCode).toBe("G");
  });

  it.each<[string, Partial<PriceLine>]>([
    ["another pack", { unit: "Box", packSize: 28 }],
    ["an unknown pack", { unit: "Box" }],
    ["another unit", { unit: "Bottle" }],
  ])("asks when it is priced for %s", (_, extra) => {
    const [best] = suggest(1, [line("Clarithromycin 500mg tabs", 52, extra)]);
    expect(best.unitNote).toBeTruthy();
    expect(sureOne([best])).toBeNull();
  });

  it("never offers another strength by itself", () => {
    expect(sureOne(suggest(0, [line("Amoxicillin 250mg caps", 20, { unit: "Box of 100" })]))).toBeNull();
  });

  it("leaves what was typed or skipped", () => {
    const sure = suggest(0, [line("Amoxicillin 500mg caps", 38, { unit: "Box of 100" })]);
    const typed = withLine(withLine(start(), 0, { price: "40" }), 1, { isSkipped: true });
    expect(fillIn(typed, () => sure).lines.map((one) => one.price)).toEqual(["40", ""]);
    const filled = fillIn(start(), (id) => (id === "a" ? sure : []));
    expect(filled.lines[0]).toMatchObject({ price: "38.00", isAuto: true, offer: "Amoxicillin 500mg caps" });
    expect(filled.filledFor).toBe("f1");
  });

  it("takes them out again for another facility, but not what was typed", () => {
    const sure = suggest(0, [line("Amoxicillin 500mg caps", 38, { unit: "Box of 100" })]);
    const filled = withLine(fillIn(start(), (id) => (id === "a" ? sure : [])), 1, { price: "50" });
    const other = changeFacility(filled, "f2");
    expect(other.lines.map((one) => one.price)).toEqual(["", "50"]);
    expect(other).toMatchObject({ facilityId: "f2", filledFor: null });
  });
});

it("says to check the unit until a price is typed", () => {
  const [bottle] = suggest(0, [line("Amoxicillin 500mg caps", 31, { unit: "Bottle" })]);
  const picked = pick(start().lines[0], bottle);
  expect(picked.picked?.unitNote).toBe("Priced per Bottle: check the unit");
  expect(typePrice(picked, "62").picked).toMatchObject({ name: "Amoxicillin 500mg caps", unitNote: null });
});

it("follows the request when its items changed", () => {
  const draft = withLine(start(), 1, { price: "50" });
  expect(matchRequest(draft, request)).toBe(draft);
  const next = matchRequest(draft, { ...request, items: [request.items[1], item("c", "New", 5, "Box")] });
  expect(next.lines.map((one) => [one.itemId, one.price])).toEqual([["b", "50"], ["c", ""]]);
});

it("says what is missing before it can be sent", () => {
  expect(Object.keys(whatIsMissing(start(), request.deadline, now))).toEqual(["items", "payment"]);
  const ready = { ...withLine(start(), 0, { price: "38" }), payment: "On delivery" };
  expect(whatIsMissing(ready, request.deadline, now)).toEqual({});
  expect(whatIsMissing(withLine(ready, 0, { isAlternative: true }), request.deadline, now)).toHaveProperty("alternative");
  expect(whatIsMissing(withLine(ready, 0, { isAlternative: true, offer: "Amoxil" }), request.deadline, now)).toEqual({});
  const early = { ...ready, validUntil: "2026-12-28T00:00:00Z", deliveryDate: "2026-12-20T00:00:00Z", facilityId: null };
  expect(Object.keys(whatIsMissing(early, request.deadline, now)).sort()).toEqual(["deliveryDate", "facility", "validUntil"]);
});

it("remembers only lines from the price list that were really offered", () => {
  const [one] = suggest(0, [line("Amoxicillin 500mg caps", 38, { unit: "Box of 100", itemCode: "AMX" })]) as PriceSuggestion[];
  const draft = start();
  const picked = { ...draft, lines: [pick(draft.lines[0], one), { ...draft.lines[1], price: "5" }] };
  expect(choicesOf(picked, request.items)).toEqual([{ product_id: "m-a", item_key: "AMX" }]);
});
