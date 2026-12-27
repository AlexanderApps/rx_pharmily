import { Stack } from "expo-router";
import { Platform } from "react-native";
import { OtherScreen } from "@/features/account/other-screen";
import { useMe } from "@/features/auth/me";

/** The one place that keeps everyone else out. The server checks each request as well. */
export default function AdminLayout() {
  const { isAdmin } = useMe();
  if (!isAdmin) return <OtherScreen />;
  return (
    <Stack screenOptions={{ headerShown: false, animation: Platform.OS === "web" ? "none" : undefined }}>
      <Stack.Screen name="kyc/record" dangerouslySingular={() => "kyc"} />
      <Stack.Screen name="facilities/record" dangerouslySingular={() => "facilities"} />
      <Stack.Screen name="help/record" dangerouslySingular={() => "help"} />
      <Stack.Screen name="rxlink/record" dangerouslySingular={() => "rxlink"} />
      <Stack.Screen name="ads/record" dangerouslySingular={() => "ads"} />
    </Stack>
  );
}
