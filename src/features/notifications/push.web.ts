import { router } from "expo-router";
import { useEffect, useState } from "react";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { toast } from "@/shared/hooks/use-toast";
import { noticeHref } from "./links";

// The public half of the key pair, safe to ship. The private half is only on the server.
const PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY;

const isPossible = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && !!PUBLIC_KEY;

/** The browser wants the key as bytes. */
export function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const base64 = (key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
}

async function subscribe(): Promise<void> {
  const worker = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const subscription =
    (await worker.pushManager.getSubscription()) ??
    (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY ?? "") }));
  const { endpoint, keys } = subscription.toJSON();
  await run(
    "register browser",
    supabase.rpc("register_push_subscription", {
      p_platform: "web",
      p_web_endpoint: endpoint,
      p_web_p256dh: keys?.p256dh,
      p_web_auth: keys?.auth,
    }),
  );
}

/** Only when notifications were allowed before. Browsers block a question nobody asked for. */
export async function addPushDevice(): Promise<void> {
  if (!isPossible() || Notification.permission !== "granted") return;
  try {
    await subscribe();
  } catch (error) {
    console.log("[push] not registered:", error instanceof Error ? error.message : error);
  }
}

/** After logging out, this browser must not show the last person's notifications. */
export async function removePushDevice(): Promise<void> {
  try {
    if (!isPossible()) return;
    const worker = await navigator.serviceWorker.getRegistration("/sw.js");
    const subscription = await worker?.pushManager.getSubscription();
    if (!subscription) return;
    await run("forget browser", supabase.from("push_subscriptions").delete().eq("web_endpoint", subscription.endpoint));
    await subscription.unsubscribe();
  } catch {
    // Offline. The next person to sign in here takes the browser over anyway.
  }
}

/** The ones that are signed out stop ringing, such as a lost phone. This browser goes on. */
export async function removeOtherPushDevices(userId: string): Promise<void> {
  const worker = isPossible() ? await navigator.serviceWorker.getRegistration("/sw.js") : undefined;
  const subscription = await worker?.pushManager.getSubscription();
  const others = supabase.from("push_subscriptions").delete().eq("user_id", userId);
  await run(
    "forget other devices",
    subscription ? others.or(`web_endpoint.is.null,web_endpoint.neq."${subscription.endpoint}"`) : others,
  );
}

/** The question comes from a button, where browsers allow it. */
export function usePushOffer(): { canOffer: boolean; turnOn: () => Promise<void> } {
  const [canOffer, setCanOffer] = useState(() => isPossible() && Notification.permission === "default");
  const turnOn = async () => {
    const answer = await Notification.requestPermission();
    setCanOffer(answer === "default");
    if (answer !== "granted") return;
    try {
      await subscribe();
      toast.success("Notifications are on for this computer");
    } catch {
      toast.error("Notifications could not be switched on");
    }
  };
  return { canOffer, turnOn };
}

/** Clicking a browser notification while the app is open: the service worker says which one. */
export function useOpenedPush(): void {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const open = ({ data }: MessageEvent) => {
      if (data?.type !== "notification-click") return;
      router.push(noticeHref({ pathname: data.pathname, params: data.params }));
    };
    navigator.serviceWorker.addEventListener("message", open);
    return () => navigator.serviceWorker.removeEventListener("message", open);
  }, []);
}
