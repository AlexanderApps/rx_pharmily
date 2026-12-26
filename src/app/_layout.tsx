import "@/global.css";
import "@/shared/utils/browser-back";

import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform } from "react-native";
import { startSession } from "@/features/auth/session-store";
import { queryClient } from "@/lib/query-client";
import { connectQueriesToDevice } from "@/lib/query-device";
import { NavigationColors } from "@/shared/theme/navigation-colors";
import { ThemeProvider } from "@/shared/theme/theme-provider";
import { useScheme } from "@/shared/theme/use-theme";
import { OverlayProvider } from "@/shared/ui/overlay-provider";

export default function RootLayout() {
  const scheme = useScheme();

  useEffect(startSession, []);
  useEffect(connectQueriesToDevice, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        <NavigationColors>
          <OverlayProvider>
            <Stack screenOptions={{ headerShown: false, animation: Platform.OS === "web" ? "none" : undefined }} />
          </OverlayProvider>
        </NavigationColors>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
