import type { Product } from "@/features/catalog/types/catalog.types";
import type { PriceTemplateItem } from "@/features/profile/types/profile.types";
import { suggestPriceLines } from "./suggest-price-lines";

const product = {
  id: "p1",
  name: "Amlodipine 10 mg tablets",
  genericName: "Amlodipine",
  strength: "10mg",
  dosageForm: "Tablet",
} as Product;

const line = (id: string, name: string, extra: Partial<PriceTemplateItem> = {}): PriceTemplateItem => ({
  id,
  product: name,
  rate: 140,
  ...extra,
});

const suggest = (items: PriceTemplateItem[], options: Partial<Parameters<typeof suggestPriceLines>[0]> = {}) =>
  suggestPriceLines({
    product,
    rfqUom: "Tablet",
    allowAlternatives: false,
    templates: [{ title: "Retail", items }],
    ...options,
  });

it("works out the price of one tablet from a box", () => {
  const [best] = suggest([line("1", "Amlodipine 10mg tabs 28's", { unit: "Box" })]);
  expect(best.unitsPerPack).toBe(28);
  expect(best.ratePerRfqUnit).toBe(5);
});

it("never offers another strength unless alternatives are allowed", () => {
  const items = [line("1", "Amlodipine 5mg tabs")];
  expect(suggest(items)).toEqual([]);
  expect(suggest(items, { allowAlternatives: true })[0].alternative).toBe(true);
});

it("puts the line chosen last time first", () => {
  const items = [line("1", "Amlodipine 10mg tabs", { itemCode: "A" }), line("2", "Amlodipine 10mg tabs", { itemCode: "B" })];
  expect(suggest(items, { remembered: new Set(["B"]) })[0].line.id).toBe("2");
});

it("ignores unrelated medicines", () => {
  expect(suggest([line("1", "Paracetamol 500mg tabs"), line("2", "Vitamin C syrup")])).toEqual([]);
});
