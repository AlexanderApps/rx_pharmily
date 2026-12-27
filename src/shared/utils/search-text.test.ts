import { searchPattern, titleOf } from "./search-text";

it.each([
  ["  insulin  ", "%insulin%"],
  ["amoxicillin/clavulanate 625", "%amoxicillin/clavulanate 625%"],
  ['50% (a,b) "x"', "%50 a b x%"],
  [" ,%_ ", null],
])("%s becomes %s", (text, pattern) => {
  expect(searchPattern(text)).toBe(pattern);
});

it("makes a title of the first sentence, and keeps a question mark", () => {
  expect(titleOf("How long does it keep? I opened it on Monday.", "x")).toBe("How long does it keep?");
  expect(titleOf("Bisoprolol 2.5 mg. One box.", "x")).toBe("Bisoprolol 2.5 mg");
  expect(titleOf(" ", "x")).toBe("x");
});
