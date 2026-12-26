import { COLOR_NAMES, LARGE_COLORS, PHONE_COLORS, toChannels, type ColorName, type Palette } from "./tokens";
import { THEME_CSS } from "./web-css";

function brightness(hex: string): number {
  const [r, g, b] = toChannels(hex)
    .split(" ")
    .map((part) => Number(part) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [brightness(a), brightness(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const APPS: ColorName[] = ["rfq", "mediscope", "donation", "job", "link", "chat", "ad"];
const PAIRS: [ColorName, ColorName][] = [
  ...(["text", "quiet", "faint", "primary", "amber", "green", "red"] as const).flatMap((ink) =>
    (["page", "surface", "card"] as const).map((back): [ColorName, ColorName] => [ink, back]),
  ),
  ["text", "sunken"],
  ["quiet", "sunken"],
  ["faint", "sunken"],
  ["onPrimary", "primary"],
  ["onPrimary", "primaryHover"],
  ["onPrimary", "primaryPress"],
  ["onTint", "tint"],
  ["onTint", "tintHover"],
  ["onTint", "tintPress"],
  ["text", "press"],
  ["quiet", "press"],
  ["red", "redPress"],
  ["white", "redSolid"],
  ["white", "redSolidPress"],
  ["onToast", "toast"],
  ["toastAction", "toast"],
  ["toastGood", "toast"],
  ["toastBad", "toast"],
  ["amber", "amberTint"],
  ["green", "greenTint"],
  ["red", "redTint"],
  ...APPS.flatMap((app): [ColorName, ColorName][] => [
    [app, `${app}Tint` as ColorName],
    [app, "card"],
  ]),
];

const PALETTES: [string, Palette][] = [
  ["light", LARGE_COLORS.light],
  ["dark", LARGE_COLORS.dark],
  ["phone light", PHONE_COLORS.light],
  ["phone dark", PHONE_COLORS.dark],
];

describe.each(PALETTES)("%s colours", (_name, colors) => {
  it.each(PAIRS)("%s is readable on %s", (ink, back) => {
    expect(contrast(colors[ink], colors[back])).toBeGreaterThanOrEqual(4.5);
  });
});

it("has the same names in light and dark", () => {
  expect(Object.keys(LARGE_COLORS.dark).sort()).toEqual([...COLOR_NAMES].sort());
});

it("gives the web a value for every colour", () => {
  for (const name of COLOR_NAMES) expect(THEME_CSS).toContain(`--c-${name}:rgb(var(--${name}))`);
  expect(THEME_CSS).toContain("--primary:0 102 204");
});
