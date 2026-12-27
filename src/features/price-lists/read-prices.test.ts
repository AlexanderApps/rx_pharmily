import { cellsOf, readPrices, toPrice } from "./read-prices";

it("reads prices as people write them", () => {
  expect(["38.50", "1,250", "GHS 9.8", "GH₵12", "12,500.75", "0.005"].map(toPrice)).toEqual([38.5, 1250, 9.8, 12, 12500.75, 0.01]);
  expect(["", "0", "-4", "500 mg", "Box of 10", "1,25", "99999999999", "12.5.1"].map(toPrice)).toEqual(Array(8).fill(null));
});

it("keeps a comma that is inside quotes", () => {
  expect(cellsOf('"Paracetamol, syrup",7.30,"5"" tube"', ",")).toEqual(["Paracetamol, syrup", "7.30", '5" tube']);
});

it("reads the sample, and says which line has no price", () => {
  const read = readPrices(
    "product,rate,unit\nAmoxicillin 500 mg caps,38.50,Box of 100\n\nCeftriaxone 1 g injection,9.80,Vial\r\nORS sachets,,Pack of 20\n",
  );
  expect(read.items).toEqual([
    { product: "Amoxicillin 500 mg caps", rate: 38.5, unit: "Box of 100" },
    { product: "Ceftriaxone 1 g injection", rate: 9.8, unit: "Vial" },
  ]);
  expect(read.withoutPrice).toEqual(["ORS sachets"]);
});

it("reads cells from Excel in any order when the first line names them", () => {
  expect(readPrices("Item name\tUnit\tSelling price\nMetformin 500 mg\tBox of 28\t1,008.75\nInsulin\t\t60").items).toEqual([
    { product: "Metformin 500 mg", rate: 1008.75, unit: "Box of 28" },
    { product: "Insulin", rate: 60, unit: null },
  ]);
});

it("doesn't need a first line with names", () => {
  expect(readPrices("Vitamin C 500 mg,12.00\nParacetamol, syrup 120 mg/5 ml,7.30,Bottle").items).toEqual([
    { product: "Vitamin C 500 mg", rate: 12, unit: null },
    { product: "Paracetamol, syrup 120 mg/5 ml", rate: 7.3, unit: "Bottle" },
  ]);
});

it("reads semicolons, and finds nothing in other text", () => {
  expect(readPrices("Zinc;4.20;Strip").items).toEqual([{ product: "Zinc", rate: 4.2, unit: "Strip" }]);
  expect(readPrices("")).toEqual({ items: [], withoutPrice: [] });
  expect(readPrices("hello there").items).toEqual([]);
});
