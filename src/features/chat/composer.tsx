import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useMe } from "@/features/auth/me";
import type { MediaType } from "@/features/media/media";
import { pickMedia } from "@/features/media/pick-media";
import { useTheme } from "@/shared/theme/use-theme";
import { Icon } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { MenuButton } from "@/shared/ui/menu-button";
import { MessageField } from "@/shared/ui/message-field";
import { ChatFile, storeInChat } from "./chat-file";
import { LinkedCard } from "./linked-card";
import { EMPTY, send, setDraft, useOutbox } from "./outbox";
import { RecordPicker } from "./record-picker";

const LONGEST = 4000;

/** What is being written, with at most one photo or video and one record. */
export function Composer({ chatId }: { chatId: string }) {
  const me = useMe();
  const client = useQueryClient();
  const { colors } = useTheme();
  const draft = useOutbox((state) => state.drafts[chatId]) ?? EMPTY;
  const { text, linked, media } = draft;
  const [isUploading, setIsUploading] = useState(false);
  const [isPicking, setIsPicking] = useState(false);

  const isReady = !isUploading && !!(text.trim() || linked || media);
  const sendIt = () => {
    if (!isReady) return;
    setDraft(chatId, EMPTY);
    void send(client, me.id, chatId, draft);
  };
  const add = async (type: MediaType) => {
    try {
      await pickMedia({
        type,
        room: 1,
        store: storeInChat(chatId, me.id),
        onStart: () => setIsUploading(true),
        onStored: (one) => setDraft(chatId, { media: one }),
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <View className="gap-2.5">
      {linked || media || isUploading ? (
        <View className="flex-row flex-wrap items-center gap-2.5 pl-1">
          {linked ? (
            <View className="flex-row items-center gap-1">
              <LinkedCard linked={linked} isPlain />
              <IconButton icon="close" label="Remove the record" onPress={() => setDraft(chatId, { linked: null })} />
            </View>
          ) : null}
          {isUploading ? (
            <View className="h-16 w-16 items-center justify-center rounded-xl bg-sunken" accessible aria-label="Adding">
              <ActivityIndicator color={colors.quiet} />
            </View>
          ) : media ? (
            <View className="flex-row items-center gap-1">
              <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-sunken">
                {media.type === "image" ? (
                  <ChatFile media={media} className="h-16 w-16">
                    {({ url }) => (
                      <Image source={url} style={{ width: 64, height: 64 }} contentFit="cover" alt="The photo you added" />
                    )}
                  </ChatFile>
                ) : (
                  <Icon name="play-circle-outline" size={28} />
                )}
              </View>
              <IconButton
                icon="close"
                label={media.type === "image" ? "Remove the photo" : "Remove the video"}
                onPress={() => setDraft(chatId, { media: null })}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      <MessageField
        value={text}
        onChange={(next) => setDraft(chatId, { text: next })}
        onSend={sendIt}
        isReady={isReady}
        maxLength={LONGEST}
        start={
          <View className="web:md:pb-[3px]">
            <MenuButton
              label="Add to your message"
              buttonLabel="Add to your message"
              icon="paperclip"
              isAtStart
              items={[
                { label: "Photo", icon: "image-outline", onPress: () => void add("image") },
                { label: "Video", icon: "video-outline", onPress: () => void add("video") },
                { label: "A request, donation or job", icon: "file-document-outline", onPress: () => setIsPicking(true) },
              ]}
            />
          </View>
        }
      />
      {isPicking ? (
        <RecordPicker
          onClose={() => setIsPicking(false)}
          onPick={(picked) => {
            setDraft(chatId, { linked: picked });
            setIsPicking(false);
          }}
        />
      ) : null}
    </View>
  );
}
