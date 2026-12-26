import { PHONE_COLORS, type Palette, type Scheme } from "./tokens";
import { useThemeStore } from "./theme-store";
import { useColorScheme } from "./use-color-scheme";

export function useScheme(): Scheme {
  const device = useColorScheme();
  const mode = useThemeStore((state) => state.themeMode);
  return (mode === "system" ? device : mode) === "dark" ? "dark" : "light";
}

/** Colours for things that can't take a class, such as icons and the keyboard cursor. */
export function useTheme(): { colors: Palette; scheme: Scheme } {
  const scheme = useScheme();
  return { colors: PHONE_COLORS[scheme], scheme };
}
