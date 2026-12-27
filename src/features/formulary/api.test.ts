import { closest, happenedText, isSameName, unitText } from "./api";

it("says the unit with how many are in it, when that is known", () => {
  expect([unitText("Box", 100), unitText("Bottle", null), unitText("Pen", 1), unitText(null, 20)]).toEqual(["Box of 100", "Bottle", "Pen", ""]);
});

it("puts the medicines that are most like it first", () => {
  const labels = ["Azithromycin 200 mg/5 ml syrup", "Azithromycin eye drops", "Azithromycin 500 mg tablets"].map((label) => ({ label }));
  expect(closest("Azithromycin 250 mg tablets", labels, 2).map(({ label }) => label)).toEqual([
    "Azithromycin 500 mg tablets",
    "Azithromycin 200 mg/5 ml syrup",
  ]);
});

it("knows the same name in another spelling, but not another strength", () => {
  expect(isSameName("azithromycin 500mg  Tablets", "Azithromycin 500 mg tablets")).toBe(true);
  expect(isSameName("Azithromycin 250 mg tablets", "Azithromycin 500 mg tablets")).toBe(false);
  expect(isSameName("Bisoprolol 2.5 mg", "Bisoprolol 25 mg")).toBe(false);
});

it("says what became of a suggestion", () => {
  const of = (status: "pending" | "approved" | "rejected" | "merged", review_comment: string | null = null, name?: string) =>
    happenedText({ status, review_comment, product: name ? { name } : null });
  expect(of("merged", null, "Dapagliflozin 10 mg tablets")).toBe("Added as “Dapagliflozin 10 mg tablets”.");
  expect(of("rejected", "Food supplements aren't in it.")).toBe("Food supplements aren't in it.");
  expect(of("rejected")).toBe("An admin didn't add it, and gave no reason.");
});
