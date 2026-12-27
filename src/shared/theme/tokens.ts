import palette from "./colors.json";

// Every colour in the app has one name here. Screens use the names, as classes
// (bg-card, text-quiet) or through useTheme(). The values live in colors.json,
// which tailwind.config.js reads too.
//
// Phones sit on plain white or black, large screens on a soft grey page, so a few
// names have their own phone value. A screen never has to know which one it gets.
export type ColorName = keyof typeof palette.light;
export type Scheme = "light" | "dark";
export type Palette = Record<ColorName, string>;

export const COLOR_NAMES = Object.keys(palette.light) as ColorName[];

export const LARGE_COLORS: Record<Scheme, Palette> = { light: palette.light, dark: palette.dark };

export const PHONE_COLORS: Record<Scheme, Palette> = {
  light: { ...palette.light, ...palette.phoneLight },
  dark: { ...palette.dark, ...palette.phoneDark },
};

/** For people and facilities who have no colour of their own. White is readable on each. */
export const AVATAR_COLORS = ["#0F766E", "#1D4ED8", "#6D28D9", "#9A3412", "#0E7490", "#9D174D"];

/** "#0066CC" to "0 102 204", the form Tailwind needs to support bg-primary/20. */
export function toChannels(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

/** The CSS variables behind the colour classes, for one palette. */
export function toVariables(colors: Palette): Record<`--${string}`, string> {
  return Object.fromEntries(COLOR_NAMES.map((name) => [`--${name}`, toChannels(colors[name])]));
}
