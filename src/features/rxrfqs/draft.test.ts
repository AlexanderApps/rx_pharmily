import { toRecord } from "./api";
import { checksOf, draftOf, missingInText, newDraft, newItem, whatIsMissing, type Draft } from "./draft";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const now = new Date(2026, 11, 26, 12);
const ready = (change: Partial<Draft> = {}): Draft => ({
  ...newDraft([{ id: "f1" }], now),
  title: "Malaria season stock",
  categories: ["Medications"],
  items: [{ ...newItem({ value: "p1", label: "Artesunate 60 mg injection", unit: "Vial" }), quantity: 120 }],
  ...change,
});

describe("a new draft", () => {
  it("asks for quotes in a week and fills in the only facility", () => {
    const draft = newDraft([{ id: "f1" }], now);
    expect(draft.facilityId).toBe("f1");
    expect(draft.deadline).toEqual(new Date(2027, 0, 2, 17));
    expect(newDraft([{ id: "f1" }, { id: "f2" }], now).facilityId).toBeNull();
    expect(newDraft([], now).facilityId).toBeNull();
  });

  it("says everything that is missing", () => {
    expect(Object.keys(whatIsMissing(newDraft([], now), now)).sort()).toEqual(["categories", "facility", "items", "title"]);
  });
});

it("names what is missing in one line", () => {
  expect(missingInText(whatIsMissing(newDraft([{ id: "f1" }], now), now))).toBe(
    "Still missing: a title, a category and items with a quantity and unit.",
  );
  expect(missingInText(whatIsMissing(ready({ categories: [] }), now))).toBe("Still missing: a category.");
});

describe("whatIsMissing", () => {
  it("is empty when it can be published", () => expect(whatIsMissing(ready(), now)).toEqual({}));

  it.each<[string, Partial<Draft>, string]>([
    ["a deadline in the past", { deadline: new Date(2026, 11, 26, 11) }, "deadline"],
    ["delivery before the deadline", { deliveryDate: new Date(2026, 11, 28) }, "deliveryDate"],
    ["a title of spaces", { title: "  " }, "title"],
    ["limited to nobody", { scope: "Restricted" }, "rules"],
    ["an item without a unit", { items: [{ ...newItem({ value: "p", label: "A", unit: " " }), quantity: 2 }] }, "items"],
    ["an item without a quantity", { items: [newItem({ value: "p", label: "A", unit: "Box" })] }, "items"],
  ])("finds %s", (_, change, field) => {
    expect(Object.keys(whatIsMissing(ready(change), now))).toEqual([field]);
  });

  it("allows delivery on the day quotes are due", () => {
    expect(whatIsMissing(ready({ deliveryDate: new Date(2027, 0, 2) }), now)).toEqual({});
  });
});

describe("checksOf", () => {
  it("counts the days and points at items without an alternative", () => {
    const checks = checksOf(ready(), now);
    expect(checks.map((check) => check.state)).toEqual(["done", "done", "done", "done", "note"]);
    expect(checks[1].label).toBe("Quotes due in 7 days");
    expect(checks[4].label).toBe("Artesunate 60 mg injection has no alternative");
  });

  it("says how many items aren't ready", () => {
    const items = [newItem({ value: "a", label: "A", unit: "Box" }), newItem({ value: "b", label: "B", unit: "Box" })];
    expect(checksOf(ready({ items }), now)[2]).toEqual({ label: "2 items need a quantity and unit", state: "missing" });
  });
});

it("a saved draft comes back as it was written", () => {
  const title = `${"Malaria season stock for all the branches ".repeat(3)}end`;
  const record = toRecord({
    id: "1",
    code: "RFQ-1",
    description: title,
    status: "draft",
    submission_deadline: "2027-01-04T17:00:00Z",
    created_at: "2026-12-26T10:00:00Z",
    is_removed: false,
    facility_id: "f1",
    facility: null,
    created_by: "me",
    published_at: null,
    categories: null,
    terms_of_service: "",
    comment: "",
    incoterms: "",
    currency: "GHS",
    min_shelf_life_months: 6,
    strict_min_shelf_life: true,
    delivery_date: "2027-01-18T17:00:00Z",
    visibility_scope: "Restricted",
    awarded_vendor_id: null,
    award_date: null,
    removed_reason: null,
    items: [{ id: "i1", quantity: "0.00", uom: "Box", allow_alternatives: true, comment: null, product_id: "p1", product: { name: "A" } }],
    rules: [{ id: "r1", rule_type: "Specific Facility", region: null, facility_type: null, facility_id: "f9", facility: { name: "Goldline" } }],
  });
  const draft = draftOf(record);
  expect(draft.title).toBe(title);
  expect(draft.items[0]).toMatchObject({ medicineId: "p1", quantity: null, unit: "Box", note: "" });
  expect(draft.rules).toEqual([{ id: "r1", type: "Specific Facility", value: "Goldline", facilityId: "f9" }]);
  expect(draftOf({ ...record, title: "RFQ-1", about: null }).title).toBe("");
});
