import { Stack } from "expo-router";
import { Platform } from "react-native";
import { OtherScreen } from "@/features/account/other-screen";
import { useMe } from "@/features/auth/me";

// Going through a list on a PC stays one page, and Back leaves it.
const LISTS = ["kyc", "facilities", "help", "rxlink", "ads", "formulary", "people", "answers", "lists"];

/** The one place that keeps everyone else out. The server checks each request as well. */
export default function AdminLayout() {
  const { isAdmin } = useMe();
  if (!isAdmin) return <OtherScreen />;
  return (
    <Stack screenOptions={{ headerShown: false, animation: Platform.OS === "web" ? "none" : undefined }}>
      {LISTS.map((name) => (
        <Stack.Screen key={name} name={`${name}/record`} dangerouslySingular={() => name} />
      ))}
    </Stack>
  );
}
