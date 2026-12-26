import { layoutFor } from "./breakpoints";

it.each([
  [390, "phone"],
  [767, "phone"],
  [768, "tablet"],
  [1279, "tablet"],
  [1280, "pc"],
  [1599, "pc"],
  [1600, "large"],
])("%i px uses the %s layout", (width, layout) => {
  expect(layoutFor(width)).toBe(layout);
});
