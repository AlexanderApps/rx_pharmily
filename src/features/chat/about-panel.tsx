import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { LIVE } from "@/features/bookmarks/api";
import type { Media } from "@/features/media/media";
import { WholeMedia } from "@/features/media/media-view";
import { APPS } from "@/shared/ui/app-label";
import { Button } from "@/shared/ui/button";
import { DetailRows } from "@/shared/ui/detail-rows";
import { Icon } from "@/shared/ui/icon";
import { Sheet } from "@/shared/ui/sheet";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { chatKeys } from "./api";
import { ChatFile } from "./chat-file";
import { bookmarkType, linkedHref } from "./linked-card";
import type { Linked } from "./types/chat.types";

const OPEN = { rfq: "Open request", mediscope: "Open search", donation: "Open donation", job: "Open job" } as const;

/** The rows of a list say only "Tomorrow, 5 pm". */
const closing = ({ type }: Linked, end: string) =>
  type === "rfq" || type === "mediscope" ? `Closes ${end.replace(/^To/, "to")}` : end;

/** Beside the messages on a PC: the record they talk about, and the photos that were sent. */
export function AboutPanel({ linked, shared }: { linked: Linked | null; shared: Media[] }) {
  return (
    <View role="complementary" aria-label="About this chat" className="w-[280px] border-l border-line">
      <ScrollView contentContainerClassName="gap-6 p-5">
        {linked ? <Record key={linked.id} linked={linked} /> : null}
        {shared.length ? <Shared shared={shared} /> : null}
      </ScrollView>
    </View>
  );
}

function Record({ linked }: { linked: Linked }) {
  // As it is now. What was sent stays when it is gone, or not shown to this person.
  const { data: live } = useQuery({
    queryKey: [...chatKeys.all, "about", linked.type, linked.id],
    queryFn: async ({ signal }) => (await LIVE[bookmarkType(linked.type)]([linked.id], signal))[0]?.[1] ?? null,
  });
  const code = live?.code ?? linked.code;
  return (
    <View className="gap-3">
      <View className="gap-1.5">
        <Text kind="help" tone="quiet">
          {"You're talking about"}
        </Text>
        <Text kind="section" role="heading" aria-level={2}>
          {live?.title ?? linked.title}
        </Text>
        {live?.tag ? (
          <View className="flex-row">
            <Tag {...live.tag} />
          </View>
        ) : live?.end ? (
          <View className="flex-row">
            <Tag label={closing(linked, live.end)} tone={live.isSoon ? "amber" : "grey"} icon="clock-outline" />
          </View>
        ) : null}
      </View>
      <DetailRows
        details={[
          { label: "From", value: live?.who ?? linked.subtitle },
          ...(code ? [{ label: "Code", value: code }] : []),
          { label: "Section", value: APPS[linked.type].label },
        ]}
      />
      {live === null ? (
        <Text kind="help" tone="faint">
          It was deleted, or it is no longer shown to you.
        </Text>
      ) : (
        <Button kind="outline" label={OPEN[linked.type]} onPress={() => router.push(linkedHref(linked))} />
      )}
    </View>
  );
}

function Shared({ shared }: { shared: Media[] }) {
  const [opened, setOpened] = useState<Media | null>(null);
  return (
    <View className="gap-2.5">
      <Text kind="strong" role="heading" aria-level={2}>
        Shared photos and videos
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {shared.map((media, index) => (
          <Pressable
            key={media.id}
            role="button"
            aria-label={`${media.type === "video" ? "Video" : "Photo"} ${index + 1} of ${shared.length}`}
            onPress={() => setOpened(media)}
            className="h-[74px] w-[74px] items-center justify-center overflow-hidden rounded-lg bg-sunken active:opacity-80"
          >
            {media.type === "video" ? (
              <Icon name="play-circle-outline" size={28} />
            ) : (
              <ChatFile media={media} className="h-[74px] w-[74px]">
                {({ url }) => <Image source={url} style={{ width: 74, height: 74 }} contentFit="cover" />}
              </ChatFile>
            )}
          </Pressable>
        ))}
      </View>
      <Sheet title={opened?.type === "video" ? "Video" : "Photo"} isOpen={!!opened} onClose={() => setOpened(null)} isWide>
        {opened ? (
          <View className="px-5 pt-1">
            <ChatFile media={opened} className="h-[420px]">
              {(media) => <WholeMedia media={media} alt="Shared photo" />}
            </ChatFile>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}
