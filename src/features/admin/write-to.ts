import { router } from "expo-router";
import { openChat } from "@/features/chat/api";
import { chatHref } from "@/features/chat/chat-href";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";

/** Opens the chat with someone, for what doesn't belong under their request. */
export async function writeTo(personId: string): Promise<void> {
  try {
    router.push(chatHref(await openChat({ personId })));
  } catch (error) {
    toast.error(`The chat didn't open. ${toAppError(error).message}`);
  }
}
