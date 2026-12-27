import { Stack } from "expo-router";
import { Platform } from "react-native";
import { SignedInFrame } from "@/features/account/signed-in-frame";
import { SignedInGate } from "@/features/auth/gate";

export default function AppLayout() {
  return (
    <SignedInGate>
      <SignedInFrame>
        <Stack screenOptions={{ headerShown: false, animation: Platform.OS === "web" ? "none" : undefined }}>
          {/* One page for all its records, so the list beside them stays as it was. */}
          <Stack.Screen name="rfqs/record" dangerouslySingular={() => "rfqs"} />
          <Stack.Screen name="mediscope/record" dangerouslySingular={() => "mediscope"} />
          <Stack.Screen name="donations/record" dangerouslySingular={() => "donations"} />
          <Stack.Screen name="jobs/record" dangerouslySingular={() => "jobs"} />
          <Stack.Screen name="ads/record" dangerouslySingular={() => "ads"} />
          <Stack.Screen name="facilities/record" dangerouslySingular={() => "facilities"} />
          <Stack.Screen name="organizations/record" dangerouslySingular={() => "organizations"} />
          <Stack.Screen name="price-lists/record" dangerouslySingular={() => "price-lists"} />
          <Stack.Screen name="cover-letters/record" dangerouslySingular={() => "cover-letters"} />
          <Stack.Screen name="help/record" dangerouslySingular={() => "help"} />
          <Stack.Screen name="rxlink/record" dangerouslySingular={() => "rxlink"} />
          <Stack.Screen name="bookmarks/record" dangerouslySingular={() => "bookmarks"} />
          <Stack.Screen name="community/record" dangerouslySingular={() => "community"} />
          <Stack.Screen name="chat/record" dangerouslySingular={() => "chat"} />
        </Stack>
      </SignedInFrame>
    </SignedInGate>
  );
}
