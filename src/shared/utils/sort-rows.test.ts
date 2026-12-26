import { parseAmount } from "./format";
import { sortRows } from "./sort-rows";

const names = (rows: { name: string }[]) => rows.map((row) => row.name).join(" ");

describe("sortRows", () => {
  const rows = [
    { name: "RFQ-10", quotes: 4 },
    { name: "RFQ-9", quotes: null },
    { name: "rfq-2", quotes: 12 },
  ];
  it("reads numbers inside names, and ignores capitals", () => {
    expect(names(sortRows(rows, (row) => row.name, false))).toBe("rfq-2 RFQ-9 RFQ-10");
  });
  it("keeps rows with nothing to sort by at the end, both ways", () => {
    expect(names(sortRows(rows, (row) => row.quotes, false))).toBe("RFQ-10 rfq-2 RFQ-9");
    expect(names(sortRows(rows, (row) => row.quotes, true))).toBe("rfq-2 RFQ-10 RFQ-9");
  });
  it("leaves the original alone", () => {
    sortRows(rows, (row) => row.name, false);
    expect(rows[0].name).toBe("RFQ-10");
  });
});

it.each([
  ["1,200.50", 1200.5],
  [" 38 ", 38],
  [".5", 0.5],
  ["24.505", 24.51],
  ["", null],
  ["12a", null],
  ["-4", null],
  ["1.2.3", null],
])("reads %j as %s", (text, amount) => expect(parseAmount(text)).toBe(amount));
