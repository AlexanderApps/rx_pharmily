import { searchPattern } from "./search-text";

it.each([
  ["  insulin  ", "%insulin%"],
  ["amoxicillin/clavulanate 625", "%amoxicillin/clavulanate 625%"],
  ['50% (a,b) "x"', "%50 a b x%"],
  [" ,%_ ", null],
])("%s becomes %s", (text, pattern) => {
  expect(searchPattern(text)).toBe(pattern);
});
