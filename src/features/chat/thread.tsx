import { useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";
import { AppState, FlatList, View } from "react-native";
import { useMe } from "@/features/auth/me";
import type { PagedList } from "@/shared/hooks/use-paged-list";
import { ListEnd } from "@/shared/ui/list-end";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { chatKeys, markChatRead, type Chat, type Message } from "./api";
import { Bubble } from "./bubble";
import { LinkedCard } from "./linked-card";
import { useOutbox } from "./outbox";
import { toRows } from "./thread-rows";

const watchApp = (onChange: () => void) => {
  const subscription = AppState.addEventListener("change", onChange);
  return () => subscription.remove();
};
/** Not behind another browser tab, and not in the phone's background. */
const useIsVisible = () =>
  useSyncExternalStore(
    watchApp,
    () => AppState.currentState !== "background" && AppState.currentState !== "inactive",
    () => true,
  );

/** What was said, the newest at the bottom. Older messages load as someone scrolls up. */
export function Thread({ chat, list }: { chat: Chat; list: PagedList<Message> }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const waiting = useOutbox((state) => state.messages);
  const rows = toRows(
    list.items,
    waiting.filter((message) => message.chatId === chat.id),
    userId,
  );

  const isFocused = useIsFocused();
  const isVisible = useIsVisible();
  const isRead = isFocused && isVisible;
  const newest = list.items[0];
  const newAt = newest && newest.senderId !== userId ? newest.createdAt : null;
  useEffect(() => {
    if (!isRead || !newAt) return;
    markChatRead(chat.id, userId, newAt)
      .then(() => client.invalidateQueries({ queryKey: chatKeys.lists(userId) }))
      // It stays new, and is marked the next time.
      .catch(() => {});
  }, [client, chat.id, userId, isRead, newAt]);

  if (!rows.length) {
    if (list.isLoading) return <RowsSkeleton count={4} />;
    if (list.error) return <ErrorView error={list.error} onRetry={list.refresh} />;
  }
  const isAboutShown = chat.about && !list.hasMore && !rows.some((row) => row.linked?.id === chat.about?.id);
  const start = (
    <View className="gap-3 px-4 pb-3 pt-4 web:md:px-5">
      {list.hasMore || list.moreError ? <ListEnd list={list} count={rows.length} /> : null}
      {isAboutShown && chat.about ? <LinkedCard linked={chat.about} /> : null}
      {rows.length ? null : (
        <Text tone="faint" className="py-6 text-center">
          {chat.kind === "group" ? `Nothing here yet. ${chat.note} can read what you write.` : `Say hello to ${chat.name}.`}
        </Text>
      )}
    </View>
  );
  return (
    <FlatList
      // Upside down, so it starts at the newest and stays there while older ones load.
      inverted
      data={rows}
      keyExtractor={(row) => row.id}
      renderItem={({ item }) => <Bubble row={item} chatId={chat.id} hasNames={chat.kind === "group"} />}
      className="flex-1"
      contentContainerClassName="web:md:w-full web:md:max-w-[960px] web:md:self-center"
      keyboardShouldPersistTaps="handled"
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.6}
      ListFooterComponent={start}
    />
  );
}
