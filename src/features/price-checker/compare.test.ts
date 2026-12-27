import { comparePrices, type FoundPrice } from "./compare";

const price = (listId: string, product: string, rate: number, unit: string | null = "Box of 100", currency = "GHS"): FoundPrice => ({
  listId,
  product,
  unit,
  rate,
  currency,
});

it("puts the same medicine in one row and marks the lowest price", () => {
  const [row, ...rest] = comparePrices(
    [price("jan", "Amoxicillin 500 mg caps", 38.5), price("sale", "AMOXICILLIN 500MG CAPS", 37), price("sale", "Amoxicillin  500 mg Caps", 36, "box of 100")],
    "amox",
  );
  expect(row).toMatchObject({ product: "Amoxicillin 500 mg caps", prices: { jan: 38.5, sale: 36 }, lowest: 36 });
  expect(rest).toEqual([]);
});

it("never compares other units, strengths or currencies", () => {
  const rows = comparePrices(
    [
      price("jan", "Bisoprolol 2.5 mg", 10),
      price("sale", "Bisoprolol 25 mg", 8),
      price("sale", "Bisoprolol 2.5 mg", 2, "Strip"),
      price("erp", "Bisoprolol 2.5 mg", 1, "Box of 100", "USD"),
    ],
    "bisoprolol",
  );
  expect(rows).toHaveLength(4);
  expect(rows.every((row) => row.lowest === null)).toBe(true);
});

it("marks nothing when every price is the same, and takes the lower of two in one list", () => {
  expect(comparePrices([price("a", "ORS", 5), price("b", "ORS", 5)], "ors")[0].lowest).toBeNull();
  expect(comparePrices([price("a", "ORS", 5), price("a", "ORS", 4)], "ors")[0]).toMatchObject({ prices: { a: 4 }, lowest: null });
});

it("puts names that start with the search first", () => {
  const rows = comparePrices([price("a", "Co-amoxiclav", 5), price("a", "Zinc", 5), price("a", "Amoxicillin", 5)], "zi");
  expect(rows.map((row) => row.product)).toEqual(["Zinc", "Amoxicillin", "Co-amoxiclav"]);
});
