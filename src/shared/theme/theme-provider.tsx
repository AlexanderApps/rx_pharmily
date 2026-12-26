import { vars } from "nativewind";
import { useEffect, type PropsWithChildren } from "react";
import { View } from "react-native";
import * as SystemUI from "expo-system-ui";
import { PHONE_COLORS, toVariables } from "./tokens";
import { useThemeStore } from "./theme-store";
import { useScheme } from "./use-theme";

const VARIABLES = {
  light: vars(toVariables(PHONE_COLORS.light)),
  dark: vars(toVariables(PHONE_COLORS.dark)),
};

export function ThemeProvider({ children }: PropsWithChildren) {
  const scheme = useScheme();

  useEffect(() => {
    void useThemeStore.persist.rehydrate();
  }, []);

  // The window behind the app, seen for a moment when screens slide or the keyboard opens.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(PHONE_COLORS[scheme].page);
  }, [scheme]);

  return (
    <View style={VARIABLES[scheme]} className="flex-1 bg-page">
      {children}
    </View>
  );
}
