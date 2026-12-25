import React, { useState } from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { APP_VERSION } from "@/shared/constants/app-version";
import { useAppSettingsStore } from "@/features/app-settings/hooks/use-app-settings";

// Shown instead of the app when this copy is older than App Settings > Minimum app version.
// The root layout sends people here, and back once their version is accepted.
export default function UpdateRequiredScreen() {
  const { colors } = useTheme();
  const minimumAppVersion = useAppSettingsStore((state) => state.minimumAppVersion);
  const fetchAppSettings = useAppSettingsStore((state) => state.fetchAppSettings);
  const [isChecking, setIsChecking] = useState(false);
  const isWeb = Platform.OS === "web";

  const handlePress = async () => {
    if (isWeb) {
      window.location.reload();
      return;
    }
    setIsChecking(true);
    await fetchAppSettings();
    setIsChecking(false);
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <View className="flex-1 items-center justify-center px-6 gap-4">
        <View
          className="w-16 h-16 rounded-full items-center justify-center"
          style={{ backgroundColor: colors.primary + "18" }}
        >
          <MaterialCommunityIcons name="cellphone-arrow-down" size={30} color={colors.primary} />
        </View>

        <Text className="text-lg font-bold text-center" style={{ color: colors.text }}>
          Update required
        </Text>

        <Text className="text-sm text-center leading-5" style={{ color: colors.textSecondary, maxWidth: 360 }}>
          {isWeb
            ? "A newer version of RxPharmily is available. Reload the page to keep going."
            : "This version of RxPharmily no longer works. Install the latest version to keep going. Your account and data are safe."}
        </Text>

        <Pressable
          onPress={handlePress}
          disabled={isChecking}
          className="mt-2 px-6 py-3 rounded-xl"
          style={{ backgroundColor: colors.primary, opacity: isChecking ? 0.6 : 1 }}
        >
          <Text className="text-sm font-semibold" style={{ color: colors.background }}>
            {isWeb ? "Reload" : isChecking ? "Checking..." : "Check again"}
          </Text>
        </Pressable>

        <Text className="text-xs text-center" style={{ color: colors.textSecondary }}>
          Your version: {APP_VERSION} · Required: {minimumAppVersion}
        </Text>
      </View>
    </SafeAreaView>
  );
}
