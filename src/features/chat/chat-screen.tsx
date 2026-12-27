import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { DELETED_NAME } from "@/features/people/deleted";
import { openPerson } from "@/features/people/open-person";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { toast } from "@/shared/hooks/use-toast";
import { Page } from "@/shared/layout/page";
import { toMenuItem, type PageAction } from "@/shared/layout/page-info";
import { PhoneFoot } from "@/shared/layout/phone-bar";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { noMatch } from "@/shared/ui/list-head";
import { MenuButton } from "@/shared/ui/menu-button";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { PersonRow } from "@/shared/ui/person-row";
import { SearchField } from "@/shared/ui/search-field";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { timeAgo } from "@/shared/utils/time-ago";
import { AboutPanel } from "./about-panel";
import { chatKeys, deleteChat, fetchShared, type Chat } from "./api";
import { chatHref } from "./chat-href";
import { Composer } from "./composer";
import { NewChatDialog } from "./new-chat";
import { Thread } from "./thread";
import { useChat, useChats, useMessages } from "./use-chats";

const LIST = "/chat" as Href;
const BESIDE = "/chat/record" as Href;

/**
 * /chat is the list, and /chat/record one conversation. A PC has the list beside it and is
 * always on the second. There ?new= opens the dialog for a new chat over them.
 */
export function ChatScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!isPhone && !isOnRecord) return <Redirect href={BESIDE} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={LIST} />;
  return (
    <FeatureGate feature="RxChat" title="Chats">
      {!isPhone ? <PcChats id={id} /> : id && isOnRecord ? <PhoneChat key={id} id={id} /> : <PhoneChats />}
    </FeatureGate>
  );
}

function PhoneChats() {
  const { newCount } = useChats();
  const write = () => router.push("/chat/new" as Href);
  return (
    <Page
      title="Chats"
      subtitle={newCount ? `${newCount} with new messages` : undefined}
      back={{ label: "Home", href: "/" }}
      actions={[{ label: "New chat", icon: "pencil-plus-outline", kind: "icon", onPress: write }]}
    >
      <ChatList onNew={write} />
    </Page>
  );
}

function PcChats({ id }: { id?: string }) {
  const { new: isNew } = useLocalSearchParams<{ new?: string }>();
  const write = () => router.setParams({ new: "1" });
  return (
    <Page title="Chats" actions={[{ label: "New chat", icon: "pencil-outline", hasIcon: true, onPress: write }]}>
      <View className="flex-1 flex-row bg-surface">
        <View role="region" aria-label="Chats" className="w-[300px] border-r border-line xl:w-[324px]">
          <ChatList onNew={write} openId={id} />
        </View>
        {id ? (
          <PcChat key={id} id={id} />
        ) : (
          <View className="flex-1">
            <StateView icon="chat-outline" title="Pick a chat" text="It opens here, beside the list." />
          </View>
        )}
      </View>
      <NewChatDialog
        isOpen={!!isNew}
        onClose={() => router.setParams({ new: undefined })}
        onPick={(picked) => router.setParams({ id: picked, new: undefined })}
      />
    </Page>
  );
}

function ChatList({ openId, onNew }: { openId?: string; onNew: () => void }) {
  const [text, setText] = useState("");
  const search = useDebounced(text.trim(), 300);
  const { list } = useChats(search);
  return (
    <>
      <View className="px-4 py-3 web:md:px-3">
        <SearchField label="Search chats" value={text} onChange={setText} />
      </View>
      <PagedListView
        list={list}
        keyOf={(chat) => chat.id}
        isFlat
        empty={
          search
            ? noMatch("chats", () => setText(""), "Only the names are searched.")
            : {
                icon: "chat-outline",
                tone: "blue",
                title: "No chats yet",
                text: "Write to someone, or to everyone at your facility.",
                action: { label: "New chat", onPress: onNew },
              }
        }
        renderItem={(chat) => (
          <PersonRow
            name={chat.name}
            color={chat.color}
            imageUrl={chat.imageUrl}
            note={chat.last?.words ?? ""}
            end={timeAgo(chat.at)}
            // The open one is being read.
            unread={chat.id === openId ? 0 : chat.newCount}
            href={chatHref(chat.id)}
            isSelected={chat.id === openId}
            hasLine
          />
        )}
      />
    </>
  );
}

/** `at` is when the last message came, as far as this person has seen. */
function useDeleteChat(id: string, at: string | undefined): PageAction {
  const { id: userId } = useMe();
  const client = useQueryClient();
  return {
    label: "Delete chat",
    icon: "trash-can-outline",
    kind: "menu",
    isDanger: true,
    onPress: async () => {
      const isSure = await confirm({
        title: "Delete this chat?",
        message: "It goes away from your list only. It comes back when someone writes in it again.",
        confirmLabel: "Delete",
        cancelLabel: "Keep it",
        destructive: true,
      });
      if (!isSure || !at) return;
      try {
        await deleteChat({ id, at }, userId);
      } catch (error) {
        toast.error(`Not deleted. ${toAppError(error).message}`);
        return;
      }
      await client.invalidateQueries({ queryKey: chatKeys.lists(userId) });
      router.replace(LIST);
    },
  };
}

/** For a conversation with one person. */
const seeProfile = ({ personId, name }: Pick<Chat, "personId" | "name">): PageAction[] =>
  personId && name !== DELETED_NAME ? [{ label: "See profile", icon: "account-outline", kind: "menu", onPress: () => openPerson(personId) }] : [];

function PhoneChat({ id }: { id: string }) {
  const { data: chat, error, refetch } = useChat(id);
  const list = useMessages(id);
  const remove = useDeleteChat(id, list.items[0]?.createdAt ?? chat?.at);
  return (
    <Page
      title={chat?.name ?? "Chat"}
      subtitle={chat?.note || undefined}
      back={{ label: "Chats", href: LIST }}
      actions={chat ? [...seeProfile(chat), remove] : undefined}
    >
      {chat ? (
        <>
          <Thread chat={chat} list={list} />
          <PhoneFoot>
            <Answer chat={chat} />
          </PhoneFoot>
        </>
      ) : (
        <NoChat error={error} onRetry={() => void refetch()} />
      )}
    </Page>
  );
}

/** Where the next message is written. Not to someone who can't read it any more. */
const Answer = ({ chat }: { chat: Chat }) =>
  chat.personId && chat.name === DELETED_NAME ? (
    <Text tone="faint" className="py-2 text-center">
      This account was deleted, so you can&apos;t write to it.
    </Text>
  ) : (
    <Composer chatId={chat.id} />
  );

const NoChat = ({ error, onRetry }: { error: Error | null; onRetry: () => void }) =>
  error ? <ErrorView error={toAppError(error)} onRetry={onRetry} /> : <RecordSkeleton />;

function PcChat({ id }: { id: string }) {
  const isTablet = useLayout() === "tablet";
  const { data: chat, error, refetch } = useChat(id);
  const list = useMessages(id);
  const { data: shared = [] } = useQuery({
    queryKey: chatKeys.shared(id),
    queryFn: ({ signal }) => fetchShared(id, signal),
    enabled: !isTablet,
  });
  if (!chat) {
    return (
      <View className="flex-1">
        <NoChat error={error} onRetry={() => void refetch()} />
      </View>
    );
  }
  // The last one that was sent, or the one it started with.
  const linked = list.items.find((message) => message.linked)?.linked ?? chat.about;
  return (
    <>
      <View role="region" aria-label={`Chat with ${chat.name}`} className="min-w-0 flex-1">
        <ChatHead chat={chat} lastAt={list.items[0]?.createdAt ?? chat.at} />
        <Thread chat={chat} list={list} />
        <View className="border-t border-line px-5 py-3">
          {/* As wide as the messages above it. */}
          <View className="w-full max-w-[920px] self-center">
            <Answer chat={chat} />
          </View>
        </View>
      </View>
      {!isTablet && (linked || shared.length) ? <AboutPanel linked={linked} shared={shared} /> : null}
    </>
  );
}

function ChatHead({ chat, lastAt }: { chat: Chat; lastAt: string }) {
  const remove = useDeleteChat(chat.id, lastAt);
  return (
    <View className="min-h-[59px] flex-row items-center gap-3 border-b border-line px-5 py-2.5">
      <Avatar name={chat.name} color={chat.color} imageUrl={chat.imageUrl} />
      <View className="min-w-0 flex-1">
        <Text kind="strong" role="heading" aria-level={2} numberOfLines={1}>
          {chat.name}
        </Text>
        {chat.note ? (
          <Text kind="help" tone="faint" numberOfLines={1}>
            {chat.note}
          </Text>
        ) : null}
      </View>
      <MenuButton label={chat.name} items={[...seeProfile(chat), remove].map(toMenuItem)} />
    </View>
  );
}
