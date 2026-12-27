import { amountText, askedText, unitWord } from "./amount";
import { formatExpiry, parseExpiry, shelfLeft } from "./expiry";

describe("an expiry date", () => {
  it.each([
    ["Mar 2027", "2027-03-31"],
    ["march 2027", "2027-03-31"],
    ["MAR 27", "2027-03-31"],
    ["Mar-2027", "2027-03-31"],
    ["Sept 2027", "2027-09-30"],
    ["03/27", "2027-03-31"],
    ["3/2027", "2027-03-31"],
    ["03-2027", "2027-03-31"],
    ["2027-03", "2027-03-31"],
    ["02.2028", "2028-02-29"],
    [" 14 Mar  2027 ", "2027-03-14"],
    ["14/3/2027", "2027-03-14"],
    ["14.03.2027", "2027-03-14"],
    ["2027-03-14", "2027-03-14"],
  ])("%s is read as %s", (text, date) => expect(parseExpiry(text)).toBe(date));

  it.each(["", "Mar", "2027", "13/2027", "31/2/2027", "soon", "Mra 2027"])("%s is not a date", (text) =>
    expect(parseExpiry(text)).toBeNull(),
  );

  it("is written the way it was read", () => {
    expect(formatExpiry("2027-03-31")).toBe("Mar 2027");
    expect(formatExpiry("2027-03-14")).toBe("14 Mar 2027");
  });

  it.each([
    ["2026-12-26", "Expired", "red"],
    ["2026-12-27", "Last day", "red"],
    ["2026-12-28", "1 day left", "red"],
    ["2027-02-28", "2 months left", "red"],
    ["2027-03-31", "3 months left", "amber"],
    ["2027-06-30", "6 months left", "amber"],
    ["2027-07-31", "7 months left", "green"],
    ["2028-11-30", "23 months left", "green"],
    ["2036-12-31", "10 years left", "green"],
  ])("%s says %s in %s", (date, label, tone) =>
    expect(shelfLeft(date, new Date("2026-12-27T21:00:00"))).toMatchObject({ label, tone }),
  );
});

describe("an amount", () => {
  it.each([
    [40, "Box", "40 boxes"],
    [1, "Box", "1 box"],
    [12, "Box of 14", "12 boxes of 14"],
    [2, "Syringe", "2 syringes"],
    [3, "Pieces", "3 pieces"],
    [3, "Piece", "3 pieces"],
    [5, "mL", "5 mL"],
    [1200, null, "1,200 units"],
  ])("%s %s reads %s", (quantity, unit, text) => expect(amountText(quantity, unit)).toBe(text));

  it("is only the number when the unit isn't known any more", () => {
    expect(askedText(15, null)).toBe("15");
    expect(unitWord(2, "Glass")).toBe("glass");
  });
});
