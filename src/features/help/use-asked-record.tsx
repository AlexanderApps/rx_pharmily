import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { RecordView } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { Card } from "@/shared/ui/card";
import { DetailRows } from "@/shared/ui/detail-rows";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { whenInText, whenLabel } from "@/shared/utils/format-date";
import { cancelAdvice, OPEN_ADVICE, refreshAsked, useAsked, type Answer, type Asked } from "./api";
import { EmergencyNote } from "./emergency";
import { ASKED, type AskedType } from "./words";

/** Where it stands, for as long as nobody has written back. */
function standing({ type, status, answers }: Asked): string | null {
  if (type === "report") {
    if (status === "submitted") return "An admin looks at it. You don't get an answer to every report, but each one is read.";
    if (status === "in_review") return "An admin is looking into it.";
    return status === "resolved" ? "This is solved. Thank you for telling us." : "An admin looked at it and closed it.";
  }
  if (type === "advice" && status === "cancelled") return "You cancelled this request.";
  if (answers.length) return null;
  if (status === "pending") return "Nobody has answered yet. You get a notification when someone does.";
  return type === "advice" && status === "accepted" ? "Someone took this on. They write to you soon." : "It was closed without an answer.";
}

/** One question, request for advice or report, with what was written back. */
export function useAskedRecord(
  type: AskedType | undefined,
  id: string | undefined,
  /** Asks something else, from the bottom of a phone. */
  onAsk: (() => void) | undefined,
): { record: RecordView | null; state?: ReactNode } {
  const me = useMe();
  const client = useQueryClient();
  const isPhone = useLayout() === "phone";
  const { data: asked, error, refetch } = useAsked(me.id, type ?? "question", type && id);
  if (!type || !id) return { record: null };
  if (!asked) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }

  const cancel = async () => {
    const isSure = await confirm({
      title: "Cancel this request?",
      message: "Nobody answers it any more. You can always ask again.",
      confirmLabel: "Cancel request",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!isSure) return;
    try {
      await cancelAdvice(asked.id);
    } catch (failure) {
      return toast.error(`Not cancelled. ${toAppError(failure).message}`);
    }
    await refreshAsked(client, me.id);
    toast.success("The request is cancelled");
  };

  const { title, status, text, answers, facts, meetsAt, createdAt } = asked;
  const isMedicine = type === "question";
  const actions: PageAction[] = [
    ...(type === "advice" && OPEN_ADVICE.includes(status)
      ? [{ label: "Cancel request", icon: "cancel", kind: "menu", isDanger: true, onPress: () => void cancel() } as const]
      : []),
    ...(isMedicine && onAsk ? [{ label: "Ask something else", icon: "plus", kind: "outline", onPhone: "bar", onPress: onAsk } as const] : []),
  ];
  const [answer] = answers;
  const details = [
    ...facts,
    { label: type === "report" ? "Sent" : "Asked", value: whenLabel(createdAt) },
    ...(answer ? [{ label: "Answered", value: whenLabel(answer.createdAt) }] : []),
    ...(meetsAt ? [{ label: "You talk", value: whenLabel(meetsAt) }] : []),
  ];
  const where = standing(asked);
  return {
    record: {
      id: `${type} ${asked.id}`,
      code: isPhone ? (isMedicine ? "Your question" : type === "advice" ? "Your request" : "Your report") : `${ASKED[type].did} ${whenInText(createdAt)}`,
      title,
      when: `${type === "report" ? "Sent" : "Asked"} ${whenInText(createdAt)}`,
      status: <Tag {...statusWord(type, status)} />,
      actions,
      aside: isPhone ? undefined : (
        <>
          <DetailRows details={details} />
          {isMedicine ? <EmergencyNote /> : null}
        </>
      ),
      body: (
        <>
          <Text selectable className="max-w-[720px]">
            {text}
          </Text>
          {answers.map((one) => (
            <AnswerCard key={one.id} answer={one} role={isMedicine ? "Pharmacist" : "Adviser"} />
          ))}
          {where ? <Banner tone="grey" icon="information-outline" text={where} /> : null}
          {isMedicine && answers.length ? (
            <Banner tone="grey" icon="information-outline" text="This is general advice. It doesn't take the place of someone who can examine you." />
          ) : null}
          {isPhone && isMedicine ? <EmergencyNote /> : null}
          {isPhone && !isMedicine ? <DetailRows details={details} /> : null}
        </>
      ),
    },
  };
}

function AnswerCard({ answer: { name, text, createdAt }, role }: { answer: Answer; role: string }) {
  return (
    <Card className="gap-2 p-4">
      <View className="flex-row items-center gap-2.5">
        <Avatar name={name} />
        <View className="min-w-0 flex-1">
          <Text kind="strong">{name}</Text>
          <Text kind="help" tone="faint">
            {role} · {whenInText(createdAt)}
          </Text>
        </View>
      </View>
      <Text tone="quiet" selectable>
        {text}
      </Text>
    </Card>
  );
}
