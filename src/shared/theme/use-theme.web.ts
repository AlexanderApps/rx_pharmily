import { COLOR_NAMES, type Palette, type Scheme } from "./tokens";
import { useThemeStore } from "./theme-store";
import { useColorScheme } from "./use-color-scheme";

export function useScheme(): Scheme {
  const device = useColorScheme();
  const mode = useThemeStore((state) => state.themeMode);
  return (mode === "system" ? device : mode) === "dark" ? "dark" : "light";
}

// The browser already knows which value applies, so each colour points at its CSS
// variable (see web-css.ts) and is never wrong for a moment.
const colors = Object.fromEntries(COLOR_NAMES.map((name) => [name, `var(--c-${name})`])) as Palette;

/** Colours for things that can't take a class, such as icons. */
export function useTheme(): { colors: Palette; scheme: Scheme } {
  return { colors, scheme: useScheme() };
}
