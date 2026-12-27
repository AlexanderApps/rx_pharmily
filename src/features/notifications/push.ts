import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { noticeHref } from "./links";

const SAVED_TOKEN = "rxpharmily-push-token";

// With the app open the phone still shows it, because no part of the app does.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/** Whether to offer switching notifications on. Phones ask by themselves after signing in. */
export function usePushOffer(): { canOffer: boolean; turnOn: () => Promise<void> } {
  return { canOffer: false, turnOn: async () => {} };
}

/** Lets the server reach this phone. Failing is no problem for the person, so it only goes to the console. */
export async function addPushDevice(): Promise<void> {
  if (!Device.isDevice) return;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Notifications",
        importance: Notifications.AndroidImportance.MAX,
      });
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await run(
      "register phone",
      supabase.rpc("register_push_subscription", { p_platform: Platform.OS, p_expo_push_token: token }),
    );
    await AsyncStorage.setItem(SAVED_TOKEN, token);
  } catch (error) {
    // Expected in RxPharmily Next, which Firebase doesn't know.
    console.log("[push] not registered:", error instanceof Error ? error.message : error);
  }
}

/** After logging out, this phone must not show the last person's notifications. */
export async function removePushDevice(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(SAVED_TOKEN);
    if (!token) return;
    await AsyncStorage.removeItem(SAVED_TOKEN);
    await run("forget phone", supabase.from("push_subscriptions").delete().eq("expo_push_token", token));
  } catch {
    // Offline. The next person to sign in here takes the phone over anyway.
  }
}

/** The ones that are signed out stop ringing, such as a lost phone. This one goes on. */
export async function removeOtherPushDevices(userId: string): Promise<void> {
  const token = await AsyncStorage.getItem(SAVED_TOKEN);
  const others = supabase.from("push_subscriptions").delete().eq("user_id", userId);
  await run("forget other devices", token ? others.or(`expo_push_token.is.null,expo_push_token.neq."${token}"`) : others);
}

/** Tapping a notification opens its record, also when that starts the app. */
export function useOpenedPush(): void {
  const response = Notifications.useLastNotificationResponse();
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { identifier, content } = response.notification.request;
    if (opened.current === identifier) return;
    opened.current = identifier;
    const data = (content.data ?? {}) as { link_pathname?: string; link_params?: Record<string, unknown> };
    router.push(noticeHref({ pathname: data.link_pathname, params: data.link_params }));
    // Otherwise the same record would open again the next time the app starts.
    Notifications.clearLastNotificationResponse();
  }, [response]);
}
