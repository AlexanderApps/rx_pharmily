import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useMe } from "@/features/auth/me";
import { supabase } from "@/lib/supabase";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { chatKeys, fetchChat, fetchChats, fetchMessages, findChats, type Chat } from "./api";

/** In case the live connection drops without a word. */
const LOOK_AGAIN = { list: 60_000, open: 20_000 };

/** The list, and how many conversations have something new. The chat button and the page share it. */
export function useChats(text = "") {
  const me = useMe();
  const canChat = me.features.includes("RxChat");
  const list = usePagedList<Chat>(
    chatKeys.list(me.id, text),
    (cursor, signal) => (text ? findChats(me, text, signal) : fetchChats(me, cursor, signal)),
    { enabled: canChat, refetchInterval: LOOK_AGAIN.list },
  );
  return { list, newCount: list.items.filter((chat) => chat.newCount).length };
}

export function useChat(id: string) {
  const me = useMe();
  return useQuery({ queryKey: chatKeys.one(id), queryFn: ({ signal }) => fetchChat(id, me, signal), enabled: !!id });
}

export const useMessages = (chatId: string) =>
  usePagedList(chatKeys.messages(chatId), (cursor, signal) => fetchMessages(chatId, cursor, signal), {
    enabled: !!chatId,
    refetchInterval: LOOK_AGAIN.open,
  });

/** New messages appear by themselves. The database only sends the ones this person may read. Once, in the frame. */
export function useLiveChats(): void {
  const me = useMe();
  const client = useQueryClient();
  const canChat = me.features.includes("RxChat");
  useEffect(() => {
    if (!canChat) return;
    const channel = supabase
      .channel(`chats:${me.id}`)
      .on<{ conversation_id: string }>("postgres_changes", { event: "*", schema: "public", table: "messages" }, (change) => {
        const id = "conversation_id" in change.new ? change.new.conversation_id : undefined;
        if (id) void client.invalidateQueries({ queryKey: chatKeys.messages(id) });
        void client.invalidateQueries({ queryKey: chatKeys.lists(me.id) });
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [client, me.id, canChat]);
}
