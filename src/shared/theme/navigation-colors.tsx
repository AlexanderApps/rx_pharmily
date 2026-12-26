import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { useMemo, type PropsWithChildren } from "react";
import { Platform } from "react-native";
import { useTheme } from "./use-theme";

/**
 * The navigator paints a background of its own behind every screen, a light grey unless
 * told otherwise. On phones it gets the page colour, so nothing shows through while
 * screens slide. On the web it stays out of the way of the colour on <html>.
 */
export function NavigationColors({ children }: PropsWithChildren) {
  const { colors, scheme } = useTheme();
  const theme = useMemo(() => {
    const base = scheme === "dark" ? DarkTheme : DefaultTheme;
    if (Platform.OS === "web") return { ...base, colors: { ...base.colors, background: "transparent" } };
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.page,
        card: colors.page,
        text: colors.text,
        border: colors.line,
        notification: colors.red,
      },
    };
  }, [colors, scheme]);

  return <ThemeProvider value={theme}>{children}</ThemeProvider>;
}
