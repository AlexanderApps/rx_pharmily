import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { audienceText } from "@/features/audience/audience";
import { can, useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { linkSearch } from "@/features/chat/linked";
import { messageFacility, sendInChat } from "@/features/chat/send-in-chat";
import { useBookmark } from "@/features/bookmarks/use-bookmark";
import { isGone, toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { RecordView } from "@/shared/layout/list-and-record";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import type { PageAction } from "@/shared/layout/page-info";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { DetailRows } from "@/shared/ui/detail-rows";
import { useExtendSheet } from "@/shared/ui/extend-sheet";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { Verified } from "@/shared/ui/verified";
import { formatCurrency } from "@/shared/utils/format";
import { formatDateTime, formatShortDate, formatTime } from "@/shared/utils/format-date";
import { printOrExportPdf } from "@/shared/utils/pdf";
import { shareText } from "@/shared/utils/share-text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { timeLeft } from "@/shared/utils/time-left";
import { AnswerSheet } from "./answer/answer-sheet";
import { whyNotAnswer } from "./answer/may-answer";
import { AnswersReceived } from "./answers-received";
import {
  deleteSearch,
  extendDeadline,
  markFound,
  mediscopeKeys,
  setStatus,
  useAnswers,
  useSearch,
  type Answer,
  type SearchRecord,
} from "./api";
import { draftOf, whatIsMissing } from "./draft";
import { Photo } from "./photo";
import { publishQuestion } from "./publish-question";
import { searchHtml } from "./utils/mediscope-pdf";

interface OpenSearch {
  record: RecordView | null;
  /** Loading, failed or gone, in place of the record. */
  state?: ReactNode;
  /** "Mark as found" is on the page, so it has the one blue button. */
  isMarkable: boolean;
}

/** The open search: what is shown and what this person can do with it. */
export function useSearchRecord(id: string | undefined): OpenSearch {
  const search = useSearch(id ?? "");
  const answers = useAnswers(id ?? "");
  const mine = useMine();
  const theirs = useOtherSearch(search.data, answers.data);
  const own = useOwnSearch(search.data, answers.data);

  if (!id) return { record: null, isMarkable: false };
  if (!search.data || isGone(search.error)) {
    if (!search.error) return { record: null, state: <RecordSkeleton />, isMarkable: false };
    const error = toAppError(search.error);
    return {
      record: null,
      isMarkable: false,
      state:
        error.kind === "not-found" ? (
          <StateView
            icon="file-search-outline"
            title="This search isn't open to you"
            text="It was closed or deleted, or it was never shared with your facility."
            action={{ label: "Back to MediScope", kind: "outline", onPress: () => router.replace("/mediscope" as Href) }}
          />
        ) : (
          <ErrorView error={error} onRetry={() => void search.refetch()} />
        ),
    };
  }

  const { data } = search;
  const isOwn = isMine(mine, data.createdBy, data.facilityId);
  const part = isOwn ? own : theirs;
  const isDraft = data.status === "draft";
  return {
    isMarkable: !!part.isMarkable,
    record: {
      code: data.code,
      title: data.product,
      place: [data.facilityName, data.facilityLocation].filter(Boolean).join(", "),
      when: data.publishedAt ? `Posted ${timeAgoInText(data.publishedAt)}` : "Not published yet",
      status: <StatusTag of="mediscope" value={data.status} />,
      actions: part.actions,
      note: part.note,
      lead: (
        <>
          {data.note ? (
            <Text tone="quiet" selectable className="max-w-[640px]">
              {data.note}
            </Text>
          ) : null}
          {data.photoUrl ? <Photo url={data.photoUrl} product={data.product} /> : null}
          {answers.error && !answers.data && !isDraft ? (
            <Banner
              tone="red"
              icon="alert-circle-outline"
              title={isOwn ? "The answers didn't load." : "Your answer didn't load."}
              action={{ label: "Try again", onPress: () => void answers.refetch() }}
            />
          ) : (
            part.lead
          )}
        </>
      ),
      aside: (
        <>
          {part.aside}
          <DetailRows
            details={[
              { icon: "clock-outline", label: "Closes", value: formatDateTime(data.deadline) },
              ...(isOwn
                ? [
                    {
                      icon: "eye-outline" as const,
                      label: "Shown to",
                      value: audienceText(data.scope, data.rules, "Every pharmacy"),
                    },
                  ]
                : [
                    {
                      icon: "calendar-blank-outline" as const,
                      label: "Posted",
                      value: data.publishedAt ? formatShortDate(data.publishedAt) : "",
                    },
                    { icon: "domain" as const, label: "Facility", value: data.facilityName },
                  ]),
            ]}
          />
        </>
      ),
      body: part.sheet,
    },
  };
}

interface Part {
  actions: PageAction[];
  note?: ReactNode;
  lead?: ReactNode;
  aside?: ReactNode;
  sheet?: ReactNode;
  isMarkable?: boolean;
}

const NOTHING: Part = { actions: [] };

/** Print and share are the same for everyone. */
function commonActions(search: SearchRecord, canPrint: boolean, answers?: Answer[]): PageAction[] {
  return [
    {
      label: "Share",
      icon: "share-outline",
      kind: "icon",
      onPress: () =>
        shareText(`${search.code}, ${search.product}`, [
          `${search.facilityName} is looking for it`,
          `Closes ${formatDateTime(search.deadline)}`,
        ]),
    },
    ...(canPrint
      ? [
          {
            label: "Print",
            icon: "printer-outline",
            kind: "icon",
            onPress: () => printOrExportPdf(searchHtml(search, answers), search.code),
          } satisfies PageAction,
        ]
      : []),
  ];
}

/** For everyone who didn't ask: read it, keep it, say "I have this". */
function useOtherSearch(search: SearchRecord | undefined, answers: Answer[] | undefined): Part {
  const me = useMe();
  const mine = useMine();
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const bookmark = useBookmark("mediscope", search?.id ?? "", {
    code: search?.code,
    title: search?.product ?? "",
    subtitle: search?.facilityName,
    status: search?.status,
  });
  if (!search) return NOTHING;

  // An admin is given everyone's answers. Only their own facility's counts here.
  const sent = answers?.find((answer) => isMine(mine, answer.createdBy, answer.facilityId));
  const lockedReason = whyNotAnswer(me, search);
  const has = { label: "I have this", icon: "check", kind: "main", lockedReason } as const;
  const toPage = () => router.push(`/mediscope/answer?id=${search.id}` as Href);
  const toDialog = () => setAnsweringId(search.id);

  const yours = (open: () => void) =>
    sent ? (
      <Banner
        tone="green"
        icon="check-circle-outline"
        title={`You have ${sent.availability === "full" ? "all" : "some"} of it`}
        text={`${formatCurrency(sent.price, sent.currency)}, sent ${timeAgoInText(sent.createdAt)}.`}
        action={lockedReason ? undefined : { label: "Change it", onPress: open }}
        isTall
      />
    ) : null;

  return {
    actions: [
      ...commonActions(search, can(me, "print.export")),
      ...sendInChat(me, linkSearch(search)),
      {
        label: bookmark.isOn ? "Remove bookmark" : "Bookmark",
        icon: bookmark.isOn ? "bookmark" : "bookmark-outline",
        kind: "icon",
        isOn: bookmark.isOn,
        onPress: bookmark.toggle,
      },
      // Not before it is known that they haven't answered yet.
      ...(sent || !answers
        ? []
        : ([
            { ...has, only: "phone", onPress: toPage },
            { ...has, only: "pc", onPress: toDialog },
          ] satisfies PageAction[])),
    ],
    note: (
      <>
        <OnPhone>{yours(toPage)}</OnPhone>
        <OnLarge>{yours(toDialog)}</OnLarge>
        {search.status === "published" || search.status === "expired" ? <TimeLeftBanner deadline={search.deadline} /> : null}
      </>
    ),
    sheet:
      answeringId === search.id && answers ? (
        <AnswerSheet search={search} sent={sent} onClose={() => setAnsweringId(null)} />
      ) : null,
  };
}

/** For whoever asked, and their colleagues: the answers, and what comes next by where it stands. */
function useOwnSearch(search: SearchRecord | undefined, answers: Answer[] | undefined): Part {
  const me = useMe();
  const client = useQueryClient();
  const [pickedId, setPickedId] = useState<string>();
  const refresh = () => client.invalidateQueries({ queryKey: mediscopeKeys.all });
  const extending = useExtendSheet({
    deadline: search?.deadline,
    note: "The answers you have stay.",
    done: "Open until",
    onExtend: async (deadline) => {
      if (!search) return;
      await extendDeadline(search.id, deadline);
      await refresh();
    },
  });
  const change = useMutation({ mutationFn: (save: () => Promise<void>) => save() });
  if (!search) return NOTHING;

  const go = async (save: () => Promise<void>, done: string): Promise<boolean> => {
    try {
      await change.mutateAsync(save);
      toast.success(done);
      await refresh();
      return true;
    } catch (error) {
      toast.error(toAppError(error).message, { label: "Try again", onPress: () => void go(save, done) });
      return false;
    }
  };

  const { status } = search;
  const count = answers?.length ?? 0;
  const some = `${count} ${count === 1 ? "answer" : "answers"}`;
  const isMade = search.createdBy === me.id;
  const isOver = timeLeft(search.deadline).state === "over";
  const isMarkable = !search.isRemoved && count > 0 && ["published", "expired", "closed"].includes(status);
  const chosen = answers?.find((answer) => answer.id === (isMarkable ? pickedId : search.foundAnswerId)) ??
    (isMarkable ? answers?.[0] : undefined);
  const message = chosen && messageFacility(me, { id: chosen.facilityId, name: chosen.facilityName }, linkSearch(search));

  const mark = async () => {
    if (!chosen) return;
    const isSure = await confirm({
      title: `Found at ${chosen.facilityName}?`,
      message:
        "This closes the search, so no more answers come in. They don't get a notification, so let them know yourself.",
      confirmLabel: "Mark as found",
    });
    if (isSure) await go(() => markFound(search.id, chosen.id), `Found at ${chosen.facilityName}`);
  };

  const isReady = !Object.keys(whatIsMissing(draftOf(search))).length;
  const edit: PageAction = {
    label: status === "draft" ? "Edit draft" : "Edit search",
    icon: "pencil-outline",
    kind: status !== "draft" ? "menu" : isReady ? "outline" : "main",
    onPhone: status === "draft" ? "bar" : undefined,
    onPress: () => router.push(`/mediscope/new?id=${search.id}` as Href),
  };
  const publish: PageAction = {
    label: "Publish",
    icon: "earth",
    kind: "main",
    busyLabel: "Publishing",
    onPress: async () => {
      if (await confirm(publishQuestion(search.scope))) await go(() => setStatus(search, "published"), "Search published");
    },
  };
  const extend: PageAction = {
    label: "Extend deadline",
    icon: "clock-plus-outline",
    kind: status === "expired" && answers && !count ? "main" : "menu",
    onPress: extending.ask,
  };
  const close: PageAction = {
    label: "Close search",
    icon: "lock-outline",
    kind: "menu",
    onPress: async () => {
      const isSure = await confirm({
        title: "Close this search?",
        message: `Nobody can answer any more. You keep ${count ? `the ${some}` : "it"}, and can open it again.`,
        confirmLabel: "Close it",
      });
      if (isSure) await go(() => setStatus(search, "closed"), "Search closed");
    },
  };
  const reopen: PageAction = {
    label: "Open again",
    icon: "lock-open-outline",
    kind: "menu",
    onPress: async () => {
      if (isOver) return extending.ask();
      const isSure = await confirm({
        title: "Open this search again?",
        message: `Pharmacies get a new notification, and can answer until ${formatDateTime(search.deadline)}.`,
        confirmLabel: "Open it",
      });
      if (isSure) await go(() => setStatus(search, "published"), "Search open again");
    },
  };
  const remove: PageAction = {
    label: status === "draft" ? "Delete draft" : "Delete search",
    icon: "trash-can-outline",
    kind: "menu",
    isDanger: true,
    onPress: async () => {
      const isSure = await confirm({
        title: status === "draft" ? "Delete this draft?" : "Delete this search?",
        message: count ? `It goes away for everyone, with its ${some}.` : "It can't be brought back.",
        confirmLabel: "Delete",
        cancelLabel: "Keep it",
        destructive: true,
      });
      if (isSure && (await go(() => deleteSearch(search.id), "Deleted"))) router.replace("/mediscope?view=mine" as Href);
    },
  };

  const isEditable = !search.isFromErp;
  const steps: Record<SearchRecord["status"], PageAction[]> = {
    draft: [...(isEditable ? [edit] : []), ...(isReady ? [publish] : [])],
    published: [...(isEditable ? [edit] : []), extend, close],
    expired: [extend, close],
    closed: [reopen],
    fulfilled: [reopen],
    cancelled: [],
  };

  return {
    isMarkable,
    actions: [
      ...commonActions(search, can(me, "print.export"), answers),
      ...(status === "published" ? sendInChat(me, linkSearch(search)) : []),
      ...(message ? [{ ...message, only: "phone" } satisfies PageAction] : []),
      ...(search.isRemoved
        ? []
        : [
            ...steps[status],
            // The database lets only the person who made it delete it.
            ...(isMade ? [remove] : []),
            ...(isMarkable
              ? [{ label: "Mark as found", icon: "check", kind: "main", only: "phone", onPress: mark } satisfies PageAction]
              : []),
          ]),
    ],
    note: (
      <>
        {search.isRemoved ? (
          <Banner
            tone="red"
            icon="alert-circle-outline"
            title="An admin took this down"
            text={search.removedReason ?? "Contact support to ask why."}
            isTall
          />
        ) : null}
        {status === "fulfilled" ? (
          <Banner
            tone="green"
            icon="check-circle-outline"
            title={chosen ? `Found at ${chosen.facilityName}` : "Found"}
          />
        ) : status === "published" || status === "expired" ? (
          <TimeLeftBanner deadline={search.deadline} />
        ) : null}
      </>
    ),
    lead:
      status === "draft" || !answers ? null : (
        <AnswersReceived search={search} answers={answers} chosenId={chosen?.id} onChoose={isMarkable ? setPickedId : undefined} />
      ),
    aside:
      isMarkable && chosen ? (
        <OnLarge>
          <ChosenAnswer answer={chosen} onMark={mark} onMessage={message?.onPress} />
        </OnLarge>
      ) : null,
    sheet: extending.sheet,
  };
}

/** The answer that is picked in the list, with the last step. */
function ChosenAnswer({ answer, onMark, onMessage }: { answer: Answer; onMark: () => Promise<void>; onMessage?: PageAction["onPress"] }) {
  return (
    <View className="gap-3.5 border-b border-line pb-5">
      <View className="gap-1">
        <Text kind="help" tone="faint">
          Chosen answer
        </Text>
        <Text kind="section" role="heading" aria-level={3}>
          {answer.facilityName}
        </Text>
        {answer.isVerified ? <Verified /> : null}
      </View>
      <DetailRows
        details={[
          { label: "Where it is", value: answer.place },
          { label: "Price", value: formatCurrency(answer.price, answer.currency) },
          { label: "Has", value: answer.availability === "full" ? "All of it" : "Some of it" },
          { label: "Sent", value: `${formatShortDate(answer.createdAt)}, ${formatTime(answer.createdAt)}` },
        ]}
      />
      <Button label="Mark as found" icon="check" busyLabel="Saving" onPress={onMark} />
      <Text kind="help" tone="faint">
        This closes the search, so no more answers come in.
      </Text>
      {onMessage ? <Button kind="outline" label="Message them" icon="chat-outline" onPress={onMessage} /> : null}
    </View>
  );
}
