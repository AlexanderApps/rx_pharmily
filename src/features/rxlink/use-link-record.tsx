import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { RecordView } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { MessageBubble } from "@/shared/ui/message-bubble";
import { MessageField } from "@/shared/ui/message-field";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { newId } from "@/shared/utils/new-id";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { closeLinkRequest, isOpenRequest, refreshLinks, sendLinkMessage, useLinkRequest, type LinkRequest } from "./api";
import { RequestPhotos } from "./photos";
import type { RxLinkStatus } from "./types/rxlink.types";

const MEANINGS: Record<RxLinkStatus, string> = {
  pending: "An admin looks at it soon. You get a notification when there is an answer.",
  acknowledged: "Someone at RxPharmily is asking around. You get a notification when there is an answer.",
  responded: "There is an answer. Write back if you need more.",
  rejected: "Nobody could help with this one.",
  resolved: "You closed this request.",
};

/** One request: the photos, where it stands, and the messages about it. */
export function useLinkRecord(id: string | undefined): { record: RecordView | null; state?: ReactNode } {
  const me = useMe();
  const client = useQueryClient();
  const isPhone = useLayout() === "phone";
  const { data: request, error, refetch } = useLinkRequest(id ?? "", me.id);
  if (!id) return { record: null };
  if (!request) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }

  const { code, title, status, createdAt, photos, messages, reason } = request;
  const isOpen = isOpenRequest(request);
  const sent = `Sent ${timeAgoInText(createdAt)}`;
  const close = async () => {
    const isSure = await confirm({
      title: "Close this request?",
      message: "Nobody goes on looking, and you can't write in it any more. You can always send a new one.",
      confirmLabel: "Close request",
      cancelLabel: "Keep it open",
    });
    if (!isSure) return;
    try {
      await closeLinkRequest(request.id);
    } catch (failure) {
      return toast.error(`Not closed. ${toAppError(failure).message}`);
    }
    await refreshLinks(client);
    toast.success("The request is closed");
  };

  const tag = <StatusTag of="rxlink" value={status} />;
  const meaning = (
    <Text tone="quiet">
      {MEANINGS[status]}
      {reason ? ` ${reason}` : ""}
    </Text>
  );
  return {
    record: {
      id: request.id,
      code: isPhone ? code : `${code} · ${sent}`,
      title,
      when: sent,
      status: tag,
      actions: isOpen
        ? [{ label: "Close request", icon: "archive-check-outline", kind: "menu", only: "phone", onPress: () => void close() }]
        : undefined,
      note: isPhone && isOpen ? undefined : meaning,
      aside: (
        <>
          <RequestPhotos photos={photos} />
          {isOpen && !isPhone ? (
            <View className="gap-1">
              <Text kind="strong" role="heading" aria-level={3}>
                Got it already?
              </Text>
              <Text tone="faint">Close it, so nobody goes on looking.</Text>
              <View className="flex-row pt-2">
                <Button kind="outline" label="Close request" busyLabel="Closing" onPress={close} />
              </View>
            </View>
          ) : null}
        </>
      ),
      body: <Messages request={request} />,
      foot: isOpen ? <Write key={request.id} request={request} /> : undefined,
      followKey: messages.length,
    },
  };
}

function Messages({ request: { messages } }: { request: LinkRequest }) {
  return (
    <View className="flex-1 gap-3.5 web:md:justify-end">
      {messages.map(({ id, text, isMine, createdAt }) => (
        <MessageBubble key={id} text={text} isMine={isMine} sender="RxPharmily" at={createdAt} />
      ))}
    </View>
  );
}

function Write({ request }: { request: LinkRequest }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const [text, setText] = useState("");
  // The same for every try at this message, so that it can't arrive twice.
  const [nextId, setNextId] = useState(newId);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setIsSending(true);
    setError(null);
    try {
      await sendLinkMessage(nextId, request.id, userId, text);
      setText("");
      setNextId(newId());
      await refreshLinks(client);
    } catch (failure) {
      setError(`Not sent. ${toAppError(failure).message}`);
    } finally {
      setIsSending(false);
    }
  };
  return (
    <View className="gap-1.5">
      {error ? (
        <Text kind="help" tone="red" role="alert" className="pl-1">
          {error}
        </Text>
      ) : null}
      <MessageField
        label="Add something, or answer"
        value={text}
        onChange={setText}
        onSend={send}
        isReady={!!text.trim() && !isSending}
        maxLength={2000}
      />
    </View>
  );
}
