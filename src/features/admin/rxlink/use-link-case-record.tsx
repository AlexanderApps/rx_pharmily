import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { sendLinkMessage } from "@/features/rxlink/api";
import { RequestPhotos } from "@/features/rxlink/photos";
import { Talk } from "@/features/talk/talk";
import { Write } from "@/features/talk/write";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import type { RecordView } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { DetailRows } from "@/shared/ui/detail-rows";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { firstNameOf } from "@/shared/utils/format";
import { whenInText } from "@/shared/utils/format-date";
import { PressedName } from "../pressed-name";
import { refreshAdmin } from "../queues";
import { ReasonSheet } from "../reason-sheet";
import { useAct } from "../use-act";
import { closeLink, isOpenLink, rejectLink, takeLink, useLinkCase } from "./api";

interface LinkRecordOptions {
  /** Keeps this one open while the list under it changes. */
  onStay: () => void;
  /** Shows the next one. */
  onDone: () => void;
}

/** Someone who looks for a medicine: their photos, the messages, and how it ends. */
export function useLinkCaseRecord(id: string | undefined, { onStay, onDone }: LinkRecordOptions): { record: RecordView | null; state?: ReactNode } {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isWide = layout === "pc" || layout === "large";
  const me = useMe();
  const act = useAct();
  const client = useQueryClient();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const { data: found, error, refetch } = useLinkCase(id);
  if (!id) return { record: null };
  if (!found) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }

  const { code, title, status, createdAt, person, personId, region, lookedAtBy, photos, messages, reason, isClosedByAsker, hasWrittenBack } = found;
  const isOpen = isOpenLink(found);
  const firstName = firstNameOf(person);
  const take = () => {
    onStay();
    return act(() => takeLink(id), `${firstName} sees that you look for it`);
  };
  const close = async () => {
    const isSure = await confirm({
      title: "Close this request?",
      message: `It leaves your list. It opens again if ${firstName} writes back.`,
      confirmLabel: "Close request",
      cancelLabel: "Keep it open",
    });
    if (isSure) await act(() => closeLink(id), "The request is closed", onDone);
  };
  const reject = () => setRejecting(id);
  const isNew = status === "pending";
  // Smaller screens keep the bar at the bottom for the answer, and the rest in the menu.
  const actions: PageAction[] =
    isWide || !isOpen
      ? []
      : [
          ...(isNew ? [{ label: "I’m looking for it", icon: "eye-outline", kind: "menu", onPress: take } as const] : []),
          { label: "Close request", icon: "archive-check-outline", kind: "menu", onPress: () => void close() },
          { label: "Not possible", icon: "close-circle-outline", kind: "menu", isDanger: true, onPress: reject },
        ];
  const sent = whenInText(createdAt);
  return {
    record: {
      id,
      code: isPhone ? code : `${code} · Sent ${sent}`,
      title,
      when: `${person}, ${sent}`,
      status: hasWrittenBack ? <Tag label="Wrote back" tone="amber" icon="clock-outline" /> : <StatusTag of="rxlink" value={status} />,
      actions,
      aside: (
        <>
          <RequestPhotos photos={photos} title="Photos" note="Health details. Open them only to help with this request." />
          <DetailRows
            details={[
              { label: "From", value: <PressedName id={personId} name={person} /> },
              { label: "Where", value: region },
              ...(lookedAtBy ? [{ label: "Looked at by", value: lookedAtBy }] : []),
            ]}
          />
          {isOpen ? null : (
            <Banner
              tone={status === "rejected" ? "red" : "grey"}
              icon="message-text-outline"
              title={status === "rejected" ? `What ${firstName} read.` : isClosedByAsker ? `${firstName} closed it.` : "An admin closed it."}
              text={status === "rejected" ? (reason ?? "") : isClosedByAsker ? "Nothing more to do." : `It opens again if ${firstName} writes back.`}
            />
          )}
        </>
      ),
      foot: isOpen ? (
        <Write
          key={id}
          label={`Answer ${firstName}`}
          onSend={async (messageId, text) => {
            onStay();
            await sendLinkMessage(messageId, id, me.id, text);
            await refreshAdmin(client);
          }}
        />
      ) : undefined,
      followKey: messages.length,
      body: (
        <>
          <Talk messages={messages} />
          {rejecting === id ? (
            <ReasonSheet
              title="Not possible?"
              note={`${firstName} gets a notification and reads why. Nobody can write in the request after that.`}
              placeholder="Nobody in Ghana has it in stock right now"
              button="Not possible"
              save={(reason) => rejectLink(id, reason)}
              said={`${firstName} hears that it isn’t possible`}
              onClose={() => setRejecting(null)}
              onDone={onDone}
            />
          ) : null}
        </>
      ),
      decision:
        isWide && isOpen
          ? {
              buttons: (
                <View className="gap-2.5">
                  {isNew ? (
                    <View className="flex-row">
                      <Button kind="outline" icon="eye-outline" label="I’m looking for it" busyLabel="Saving" isWide onPress={take} />
                    </View>
                  ) : null}
                  <View className="flex-row gap-2.5">
                    <Button kind="danger" label="Not possible" isWide onPress={reject} />
                    <Button kind="outline" label="Close request" isWide onPress={close} />
                  </View>
                  <Text kind="help" tone="faint">
                    If it isn’t possible, you say why. {firstName} gets a notification.
                  </Text>
                </View>
              ),
            }
          : undefined,
    },
  };
}
