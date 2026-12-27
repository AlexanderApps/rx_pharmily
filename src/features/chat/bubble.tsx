import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { MediaView } from "@/features/media/media-view";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { MenuButton } from "@/shared/ui/menu-button";
import { Text } from "@/shared/ui/text";
import { COPY, copyText } from "@/shared/utils/copy-text";
import { formatTime } from "@/shared/utils/format-date";
import { deleteMessage, refreshChat } from "./api";
import { ChatFile } from "./chat-file";
import { LinkedCard } from "./linked-card";
import { discard, sendAgain } from "./outbox";
import type { ThreadRow } from "./thread-rows";

interface BubbleProps {
  row: ThreadRow;
  chatId: string;
  /** Where more than two people talk, it says who. */
  hasNames: boolean;
}

/** One message. Pressing it shows what can be done with it. */
export function Bubble({ row, chatId, hasNames }: BubbleProps) {
  const [isPicked, setIsPicked] = useState(false);
  const { isMine, isFirst, isLast, isDeleted, sender, text, linked, media, createdAt, outgoing, day } = row;
  const side = isMine ? "items-end" : "items-start";
  const isSent = !outgoing && !isDeleted;
  // One without words has nothing to press, so its own dots are beside it.
  const withDots = (what: string, shown: ReactNode) =>
    isMine && isSent && !text ? (
      <View className="max-w-full flex-row items-center gap-1">
        <DeleteDots what={what} row={row} chatId={chatId} />
        {shown}
      </View>
    ) : (
      shown
    );
  return (
    <View className={`gap-1 px-4 web:md:px-5 ${isLast ? "pb-3" : "pb-1"} ${side}`}>
      {day ? (
        <Text kind="small" tone="faint" role="heading" aria-level={3} className="self-center pb-2 pt-1">
          {day}
        </Text>
      ) : null}
      {hasNames && !isMine && isFirst ? (
        <Text kind="small" tone="faint" className="pl-1 font-semibold">
          {sender}
        </Text>
      ) : null}
      {linked ? withDots("your record", <LinkedCard linked={linked} />) : null}
      {media
        ? withDots(
            media.type === "video" ? "your video" : "your photo",
            <View className="w-[250px] max-w-full shrink">
              <ChatFile media={media} className="h-[190px] rounded-2xl web:md:rounded-xl">
                {(opened) => <MediaView media={[opened]} title={isMine ? "Your photo" : `Photo from ${sender}`} />}
              </ChatFile>
            </View>,
          )
        : null}
      {isDeleted ? (
        <View className="flex-row items-center gap-1.5 rounded-2xl border border-line px-3.5 py-2">
          <Icon name="cancel" size={16} tone="faint" />
          <Text tone="faint">{isMine ? "You deleted this message" : "This message was deleted"}</Text>
        </View>
      ) : text ? (
        <Pressable
          role={isSent ? "button" : undefined}
          aria-expanded={isSent ? isPicked : undefined}
          onPress={isSent ? () => setIsPicked(!isPicked) : undefined}
          className={`max-w-[290px] rounded-2xl px-3.5 py-2.5 web:md:max-w-[480px] ${isMine ? "bg-primary" : "bg-sunken"} ${outgoing ? "opacity-70" : ""}`}
        >
          <Text tone={isMine ? "onPrimary" : "text"}>{text}</Text>
        </Pressable>
      ) : null}
      {isPicked && isSent ? <Tools row={row} chatId={chatId} /> : null}
      {outgoing ? (
        <Outgoing row={row} />
      ) : isLast ? (
        <Text kind="small" tone="faint" className="px-1">
          {formatTime(createdAt)}
        </Text>
      ) : null}
    </View>
  );
}

function Outgoing({ row: { outgoing } }: { row: ThreadRow }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  if (!outgoing?.hasFailed) {
    return (
      <Text kind="small" tone="faint" className="px-1">
        Sending
      </Text>
    );
  }
  return (
    <View className="flex-row items-center gap-1" role="alert">
      <Icon name="alert-circle-outline" size={16} tone="red" />
      <Text kind="help" tone="red" className="pr-1">
        Not sent
      </Text>
      <Button kind="tint" label="Try again" onPress={() => sendAgain(client, userId, outgoing)} />
      <Button kind="plain" label="Remove" onPress={() => discard(outgoing.id)} />
    </View>
  );
}

function useDeleteMessage(row: ThreadRow, chatId: string): () => Promise<void> {
  const { id: userId } = useMe();
  const client = useQueryClient();
  return async () => {
    const isSure = await confirm({
      title: "Delete this message?",
      message: "It goes away for everyone in this chat. They see that a message was deleted.",
      confirmLabel: "Delete",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!isSure) return;
    try {
      await deleteMessage(row.id);
    } catch (error) {
      toast.error(`Not deleted. ${toAppError(error).message}`);
      return;
    }
    await refreshChat(client, chatId, userId);
  };
}

interface OwnProps {
  row: ThreadRow;
  chatId: string;
}

function DeleteDots({ what, row, chatId }: OwnProps & { what: string }) {
  const remove = useDeleteMessage(row, chatId);
  return <MenuButton label={what} items={[{ label: "Delete", icon: "trash-can-outline", isDanger: true, onPress: () => void remove() }]} />;
}

function Tools({ row, chatId }: OwnProps) {
  const remove = useDeleteMessage(row, chatId);
  return (
    <View className="flex-row">
      <Button kind="plain" icon={COPY.icon} label={COPY.word} onPress={() => copyText(row.text)} />
      {row.isMine ? <Button kind="plain" icon="trash-can-outline" label="Delete" onPress={remove} /> : null}
    </View>
  );
}
