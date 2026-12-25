import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, FlatList, Pressable, TextInput, ActivityIndicator, StyleSheet, Platform} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/shared/hooks/use-theme";
import BottomSheet from "@/shared/components/bottom-sheet";
import { BsFlatList } from "@/shared/components/bs/bs-primitives";
import ChatListItem from "@/features/chat/components/chat-list-item";
import ChatListSkeleton from "@/features/chat/components/chat-list-skeleton";
import { useChatStore, UserSearchResult } from "@/features/chat/hooks/use-chat-data";
import PermissionGate from "@/shared/components/permission-gate";
import { useBreakpoint, useDesktopWeb } from "@/shared/hooks/use-breakpoint";
import PageHeader from "@/shared/components/page-header";
import { ChatThread } from "@/app/chat/thread";

export default function ChatListScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const breakpoint = useBreakpoint();
  const isDesktop = useDesktopWeb();
  const { selected } = useLocalSearchParams<{ selected?: string }>();
  // Wide web shows the list and the open thread side by side. The open
  // conversation lives in the URL (?selected=<id>) so it survives reload and
  // back/forward. Every other size keeps the list -> /chat/thread navigation.
  const twoPane = Platform.OS === "web" && breakpoint === "wide";
  const conversations = useChatStore((state) => state.conversations);
  const messagesByConversation = useChatStore(
    (state) => state.messagesByConversation,
  );
  const fetchConversations = useChatStore((state) => state.fetchConversations);
  const userResults = useChatStore((state) => state.userResults);
  const searchUsers = useChatStore((state) => state.searchUsers);
  const startConversation = useChatStore((state) => state.startConversation);
  const markConversationRead = useChatStore(
    (state) => state.markConversationRead,
  );

  const newChatSheetRef = useRef<BottomSheetModal>(null);
  const [userSearch, setUserSearch] = useState("");
  const [startingChatWith, setStartingChatWith] = useState<string | null>(null);
  // isLoading starts false (the store's initial state) and only flips to
  // true once fetchConversations() actually begins — which itself has an
  // async gap before that happens. Gating the skeleton on isLoading alone
  // meant a fresh mount briefly rendered the FlatList's "No conversations
  // yet" empty state before the fetch had even started, then flipped to
  // the skeleton, then to the real result. This local flag starts false
  // and only becomes true once the very first fetch attempt has actually
  // finished, so the screen goes straight from mount to loading to its
  // final state.
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  useEffect(() => {
    fetchConversations().finally(() => setHasLoadedOnce(true));
  }, []);

  useEffect(() => {
    const handle = setTimeout(() => searchUsers(userSearch), 300);
    return () => clearTimeout(handle);
  }, [userSearch]);

  const sorted = useMemo(
    () =>
      [...conversations].sort(
        (a, b) =>
          new Date(b.lastMessageAt).getTime() -
          new Date(a.lastMessageAt).getTime(),
      ),
    [conversations],
  );

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [conversations],
  );

  const openThread = (conversationId: string) => {
    markConversationRead(conversationId);
    if (twoPane) {
      router.setParams({ selected: conversationId });
      return;
    }
    router.push({ pathname: "/chat/thread", params: { id: conversationId } });
  };

  const handleStartChat = async (user: UserSearchResult) => {
    if (startingChatWith) return;
    setStartingChatWith(user.id);
    const conversationId = await startConversation({
      id: user.id,
      name: user.name,
      facility: user.facility,
      avatarColor: user.avatarColor,
    });
    setStartingChatWith(null);
    if (!conversationId) return;
    newChatSheetRef.current?.dismiss();
    openThread(conversationId);
  };

  const unreadLabel =
    totalUnread > 0 ? `${totalUnread} unread message${totalUnread > 1 ? "s" : ""}` : "You're all caught up";
  const openNewChat = () => {
    setUserSearch("");
    newChatSheetRef.current?.present();
  };

  return (
    <PermissionGate permission="chat.use" featureName="RxChat">
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        backgroundColor: colors.background,
      }}
    >
    <View
      className="flex-1"
      style={{
        ...(twoPane
          ? { flex: 0, flexBasis: 380, flexShrink: 0, borderRightWidth: 1, borderRightColor: colors.border }
          : null),
        backgroundColor: colors.background,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {isDesktop ? (
        <PageHeader
          title="Chats"
          subtitle={unreadLabel}
          breadcrumbs={[]}
          primaryAction={{ label: "New chat", icon: "pencil-plus-outline", onPress: openNewChat }}
        />
      ) : (
      <View
        className="flex-row items-center justify-between px-5 py-4 border-b"
        style={{ borderBottomColor: colors.border }}
      >
        <View className="flex-row items-center gap-3 flex-1">
          {Platform.OS !== "web" && (
          <Pressable onPress={() => router.back()} className="p-1">
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          )}
          <View>
            <Text className="text-2xl font-bold" style={{ color: colors.text }}>Chats</Text>
            <Text className="text-xs mt-[3px]" style={{ color: colors.textSecondary }}>
              {unreadLabel}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={openNewChat}
          className="w-10 h-10 rounded-full items-center justify-center"
          style={{ backgroundColor: colors.primary }}
        >
          <MaterialCommunityIcons name="pencil-plus-outline" size={18} color="#fff" />
        </Pressable>
      </View>
      )}

      {!hasLoadedOnce ? (
        <ChatListSkeleton />
      ) : (
        <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
          <FlatList
            data={sorted}
            extraData={twoPane ? selected : null}
            keyExtractor={(item) => item.id}
            contentContainerStyle={
              sorted.length === 0 ? { flexGrow: 1 } : undefined
            }
            ItemSeparatorComponent={() => (
              <View
                style={{ height: StyleSheet.hairlineWidth, marginLeft: 74, backgroundColor: colors.border }}
              />
            )}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center gap-2.5 px-10 pt-20">
                <MaterialCommunityIcons
                  name="chat-outline"
                  size={40}
                  color={colors.textSecondary}
                />
                <Text className="text-[13px] text-center" style={{ color: colors.textSecondary }}>
                  {isDesktop ? "No conversations yet. Start one with New chat above." : "No conversations yet. Start one with the pencil icon above."}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const messages = messagesByConversation[item.id] ?? [];
              return (
                <ChatListItem
                  conversation={item}
                  lastMessage={messages[messages.length - 1]}
                  onPress={() => openThread(item.id)}
                  selected={twoPane && item.id === selected}
                />
              );
            }}
          />
        </Animated.View>
      )}

      <BottomSheet
        ref={newChatSheetRef}
        title="Start a new chat"
        snapPoints={["55%"]}
        showHandle
        cornerRadius={20}
        padding={0}
        enablePanDownToClose
        backgroundColor={colors.backgroundSecondary}
      >
        <View className="px-4 pt-3 pb-1">
          <View
            className="flex-row items-center gap-2 rounded-[10px] px-3 py-[9px]"
            style={{ backgroundColor: colors.backgroundElement }}
          >
            <MaterialCommunityIcons name="magnify" size={16} color={colors.textSecondary} />
            <TextInput
              value={userSearch}
              onChangeText={setUserSearch}
              placeholder="Search by name..."
              placeholderTextColor={colors.textSecondary}
              className="flex-1 text-[13px] p-0"
              style={{ color: colors.text }}
            />
          </View>
        </View>
        <BsFlatList
          style={{ flex: 1 }}
          data={userResults}
          ListEmptyComponent={
            userSearch.trim().length > 0 ? (
              <Text className="text-[13px] text-center" style={{ color: colors.textSecondary }}>
                No users found.
              </Text>
            ) : (
              <Text className="text-[13px] text-center" style={{ color: colors.textSecondary }}>
                Search for someone by name to start a chat.
              </Text>
            )
          }
          keyExtractor={(p: UserSearchResult) => p.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
          renderItem={({ item }: { item: UserSearchResult }) => (
            <Pressable
              onPress={() => handleStartChat(item)}
              disabled={!!startingChatWith}
              className="flex-row items-center gap-3 py-2.5 px-1 rounded-[10px]"
              style={({ pressed }) => ({
                backgroundColor: pressed ? colors.backgroundElement : "transparent",
                opacity: startingChatWith && startingChatWith !== item.id ? 0.4 : 1,
              })}
            >
              <View
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{ backgroundColor: item.avatarColor }}
              >
                <Text className="text-white text-[13px] font-bold">
                  {item.name
                    .split(" ")
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join("")}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                  {item.name}
                </Text>
                <Text className="text-xs mt-px" style={{ color: colors.textSecondary }}>
                  {item.facility}
                </Text>
              </View>
              {startingChatWith === item.id && (
                <ActivityIndicator size="small" color={colors.textSecondary} />
              )}
            </Pressable>
          )}
        />
      </BottomSheet>
    </View>
    {twoPane && (
      <View style={{ flex: 1, minWidth: 0 }}>
        {selected ? (
          <ChatThread key={selected} conversationId={selected} embedded />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }}>
            <MaterialCommunityIcons name="message-text-outline" size={44} color={colors.textSecondary} />
            <Text className="text-[15px] font-semibold" style={{ color: colors.text }}>
              Select a conversation
            </Text>
            <Text className="text-[13px]" style={{ color: colors.textSecondary }}>
              Pick a chat from the list, or start a new one.
            </Text>
          </View>
        )}
      </View>
    )}
    </View>
    </PermissionGate>
  );
}
