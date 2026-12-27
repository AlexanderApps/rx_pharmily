import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { AnswerCard } from "@/features/help/answer-card";
import { ASKED, type AskedType } from "@/features/help/words";
import { OPEN_ADVICE } from "@/features/help/api";
import { Talk } from "@/features/talk/talk";
import { Write } from "@/features/talk/write";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import type { RecordView } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { DetailRows } from "@/shared/ui/detail-rows";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { whenInText, whenLabel } from "@/shared/utils/format-date";
import { firstNameOf } from "@/shared/utils/format";
import { PressedName } from "../pressed-name";
import { refreshAdmin } from "../queues";
import { useAct } from "../use-act";
import { useDecision, type Answer } from "../use-decision";
import { writeTo } from "../write-to";
import { closeQuestion, finishAdvice, giveAdvice, setReport, useHelpCase, type HelpCase } from "./api";
import { PlanTalk } from "./plan-talk";
import { useAnswer } from "./use-answer";

const CODES: Record<AskedType, string> = { question: "Question", advice: "Advice", report: "Report" };

interface HelpRecordOptions {
  /** Keeps this one open while the list under it changes. */
  onStay: () => void;
  /** Shows the next one. */
  onDone: () => void;
}

/** A question, a request for advice or a report, with everything to answer it. */
export function useHelpRecord(
  type: AskedType | undefined,
  id: string | undefined,
  { onStay, onDone }: HelpRecordOptions,
): { record: RecordView | null; state?: ReactNode } {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isWide = layout === "pc" || layout === "large";
  const { fullName } = useMe();
  const act = useAct();
  const client = useQueryClient();
  const { data: found, error, refetch } = useHelpCase(type, id);
  const answer = useAnswer(id ?? "", onDone);

  const isOpen = !!found && isOpenCase(found);
  const firstName = firstNameOf(found?.person ?? "");
  const answers = found && isOpen ? answersFor(found, firstName) : [];
  const chat = () => writeTo(found?.personId ?? "");
  const lookInto = () => {
    onStay();
    return act(() => setReport(id!, "in_review"), `${firstName} sees that you look into it`);
  };
  const isNew = type === "report" && found?.status === "submitted";
  const { decision } = useDecision({
    id: `${type} ${id}`,
    answers,
    onDecided: onDone,
    extra:
      isWide && type !== "question" ? (
        <>
          <View className="flex-row">
            <Button kind="outline" icon="chat-outline" label={`Chat with ${firstName}`} isWide onPress={chat} />
          </View>
          {isNew ? (
            <View className="flex-row">
              <Button kind="outline" icon="eye-outline" label="I’m looking into it" busyLabel="Saving" isWide onPress={lookInto} />
            </View>
          ) : null}
        </>
      ) : undefined,
  });

  if (!type || !id) return { record: null };
  if (!found) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }

  const { title, status, text, createdAt, personId, person, meetsAt, device, reportCount } = found;
  const isAdvice = type === "advice";
  // Smaller screens keep the bar at the bottom for the answer, and the rest in the menu.
  const inMenu = !isWide && isOpen;
  const actions: PageAction[] = [
    ...(inMenu && type !== "question" ? [{ label: `Chat with ${firstName}`, icon: "chat-outline", kind: "menu", onPress: chat } as const] : []),
    ...(inMenu && isNew ? [{ label: "I’m looking into it", icon: "eye-outline", kind: "menu", onPress: lookInto } as const] : []),
    ...(inMenu && isAdvice
      ? [{ label: "Mark as finished", icon: "check-circle-outline", kind: "menu", onPress: () => void act(() => finishAdvice(id), answers[0].said, onDone) } as const]
      : []),
    ...(isPhone && isOpen && type === "question"
      ? [{ label: "Close without an answer", icon: "archive-outline", kind: "menu", isDanger: true, onPress: () => void closeOne(found, act, onDone) } as const]
      : []),
  ];
  const details = [
    { label: type === "question" ? "Asked by" : "From", value: <PressedName id={personId} name={person} /> },
    ...found.facts.filter(({ label }) => label !== "Number"),
    ...(type === "report" ? [{ label: `Reports by ${firstName}`, value: `${reportCount} in all` }] : []),
    ...(meetsAt && !isOpen ? [{ label: "You talked", value: whenLabel(meetsAt) }] : []),
  ];
  const messages = [
    { id: found.id, text, isMine: false, name: person, createdAt },
    ...found.answers.map((one) => ({ ...one, isMine: one.senderId !== personId })),
  ];
  const facts = (
    <>
      <DetailRows details={details} />
      {isAdvice && isOpen ? <PlanTalk key={id} requestId={id} firstName={firstName} meetsAt={meetsAt} /> : null}
      {type === "question" && isOpen && !isPhone ? <OnlyOnce /> : null}
      {type === "report" && isOpen ? (
        <Text kind="help" tone="faint">
          {firstName} sees where it stands. There is no answer to a report, so write to them if you need more.
        </Text>
      ) : null}
    </>
  );
  const number = found.facts.find(({ label }) => label === "Number")?.value;
  const did = isAdvice && number ? `${number} · Asked` : ASKED[type].did;
  return {
    record: {
      id: `${type} ${id}`,
      code: isPhone ? CODES[type] : `${did} ${whenInText(createdAt)}`,
      title,
      when: `${type === "report" ? "Sent" : "Asked"} ${whenInText(createdAt)}`,
      status: isNew ? <Tag label="New" tone="amber" icon="clock-outline" /> : <Tag {...statusWord(type, status)} />,
      actions,
      // Where they stand under each other, what someone asks comes first.
      aside: isWide || isAdvice ? facts : undefined,
      foot:
        isAdvice && isOpen ? (
          <Write
            key={id}
            label={`Answer ${firstName}`}
            onSend={async (messageId, words) => {
              onStay();
              await giveAdvice(messageId, id, fullName, words);
              await refreshAdmin(client);
            }}
          />
        ) : undefined,
      followKey: isAdvice ? messages.length : undefined,
      body: isAdvice ? (
        <Talk messages={messages} />
      ) : (
        <>
          <Text selectable className="max-w-[720px]">
            {text}
          </Text>
          {device ? (
            <View className="rounded-xl bg-sunken px-3.5 py-2.5">
              <Text kind="help" tone="quiet" selectable>
                {device}
              </Text>
            </View>
          ) : null}
          {isWide ? null : facts}
          {found.answers.map((one) => (
            <AnswerCard key={one.id} answer={one} />
          ))}
          {type === "question" && isOpen ? (
            isPhone ? (
              <>
                {answer.fields}
                <OnlyOnce />
              </>
            ) : (
              <Card className="gap-4 p-4">
                {answer.fields}
                <View className="flex-row justify-end">{answer.button}</View>
              </Card>
            )
          ) : null}
        </>
      ),
      decision: isAdvice && !isWide ? undefined : isPhone && type === "question" && isOpen ? { buttons: answer.button } : decision,
    },
  };
}

const isOpenCase = ({ type, status }: HelpCase) =>
  type === "question" ? status === "pending" : type === "advice" ? OPEN_ADVICE.includes(status) : status === "submitted" || status === "in_review";

const OnlyOnce = () => (
  <Banner tone="grey" icon="information-outline" text="Only someone who may give advice on medicines should answer. It can be answered once." />
);

const CLOSED = "It’s closed without an answer";

const askToClose = (name: string) =>
  confirm({
    title: "Close it without an answer?",
    message: `${name} sees that it was closed, and that nobody answered.`,
    confirmLabel: "Close it",
    cancelLabel: "Go back",
    destructive: true,
  });

async function closeOne({ id, person }: HelpCase, act: ReturnType<typeof useAct>, onDone: () => void) {
  if (await askToClose(firstNameOf(person))) await act(() => closeQuestion(id), CLOSED, onDone);
}

function answersFor({ type, id }: HelpCase, firstName: string): Answer[] {
  if (type === "question") {
    return [{ label: "Close without an answer", kind: "danger", check: () => askToClose(firstName), save: () => closeQuestion(id), said: CLOSED }];
  }
  if (type === "advice") return [{ label: "Mark as finished", kind: "main", save: () => finishAdvice(id), said: `You’re done with ${firstName}` }];
  return [
    { label: "Close", kind: "danger", save: () => setReport(id, "dismissed"), said: "The report is closed" },
    { label: "Solved", kind: "main", save: () => setReport(id, "resolved"), said: `${firstName} sees that it’s solved` },
  ];
}
