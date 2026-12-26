import { findMatch } from "./find-match";

const marked = (title: string, search: string) =>
  findMatch(title, search)
    .map((part) => (part.isMatch ? `[${part.text}]` : part.text))
    .join("");

it.each([
  ["Insulin glargine", "insulin", "[Insulin] glargine"],
  ["Check the price of insulin", "INSULIN ", "Check the price of [insulin]"],
  ["Zinc sulfate", "insulin", "Zinc sulfate"],
  ["Zinc sulfate", " ", "Zinc sulfate"],
])("marks %s for %s", (title, search, expected) => {
  expect(marked(title, search)).toBe(expected);
});
