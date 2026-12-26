import { Redirect, Stack, useGlobalSearchParams } from "expo-router";
import { Platform } from "react-native";
import { Starting } from "@/features/auth/gate";
import { nextHref } from "@/features/auth/next-page";
import { useSessionStore } from "@/features/auth/session-store";

/** The pages for people who aren't signed in. Once they are, they go where they wanted to be. */
export default function AuthLayout() {
  const { session, isReady, isResetting } = useSessionStore();
  const { next } = useGlobalSearchParams();
  if (!isReady) return <Starting />;
  if (session && !isResetting) return <Redirect href={nextHref(next)} />;
  return <Stack screenOptions={{ headerShown: false, animation: Platform.OS === "web" ? "none" : undefined }} />;
}
