import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { useColorScheme } from "react-native";
import { useTheme } from "@/shared/hooks/use-theme";

// import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from "@/shared/components/app-tabs";

export default function TabLayout() {
  const { resolvedTheme, colors } = useTheme();
  // Use the app background (the canvas on desktop) so the navigator's default grey
  // does not show as a hairline beside the width-capped column.
  const base = resolvedTheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: colors.background } };

  return (
    <ThemeProvider value={navTheme}>
      {/*<AnimatedSplashOverlay />*/}
      <AppTabs />
    </ThemeProvider>
  );
}
