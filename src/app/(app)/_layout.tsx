import { Stack } from "expo-router";
import { Platform } from "react-native";
import { SignedInFrame } from "@/features/account/signed-in-frame";
import { SignedInGate } from "@/features/auth/gate";

export default function AppLayout() {
  return (
    <SignedInGate>
      <SignedInFrame>
        <Stack screenOptions={{ headerShown: false, animation: Platform.OS === "web" ? "none" : undefined }} />
      </SignedInFrame>
    </SignedInGate>
  );
}
