import { router } from "expo-router";
import { create } from "zustand";
import type { Me } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import type { PageAction } from "@/shared/layout/page-info";
import { openChat } from "./api";
import { chatHref } from "./chat-href";
import { attachRecord } from "./outbox";
import type { Linked } from "./types/chat.types";

/** The record someone wants to send, while they pick who to. */
export const useSendInChat = create<{ linked: Linked | null }>(() => ({ linked: null }));

/** Opens the conversation with the record put in. Nothing is sent until they press Send. */
export function writeAbout(chatId: string, linked: Linked): void {
  attachRecord(chatId, linked);
  router.push(chatHref(chatId));
}

const canChat = (me: Pick<Me, "features">) => me.features.includes("RxChat");

/** Under a record's three dots. */
export const sendInChat = (me: Pick<Me, "features">, linked: Linked): PageAction[] =>
  canChat(me)
    ? [{ label: "Send in a chat", icon: "chat-outline", kind: "menu", onPress: () => useSendInChat.setState({ linked }) }]
    : [];

/** To everyone at the facility a record is from. Null for someone without RxChat, or who works there. */
export function messageFacility(
  me: Pick<Me, "features" | "facilities">,
  facility: { id: string; name: string },
  linked: Linked,
): PageAction | null {
  if (!canChat(me) || me.facilities.some((one) => one.id === facility.id)) return null;
  return {
    label: `Message ${facility.name}`,
    icon: "chat-outline",
    kind: "menu",
    onPress: async () => {
      try {
        writeAbout(await openChat({ facilityId: facility.id }, linked), linked);
      } catch (error) {
        toast.error(`The chat didn't open. ${toAppError(error).message}`);
      }
    },
  };
}
