import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { can, useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { linkRequest } from "@/features/chat/linked";
import { messageFacility, sendInChat } from "@/features/chat/send-in-chat";
import { useBookmark } from "@/features/bookmarks/use-bookmark";
import { isGone, toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { RecordView } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { Banner } from "@/shared/ui/banner";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { formatCurrency } from "@/shared/utils/format";
import { formatDate, formatDateTime } from "@/shared/utils/format-date";
import { printOrExportPdf } from "@/shared/utils/pdf";
import { shareText } from "@/shared/utils/share-text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { timeLeft } from "@/shared/utils/time-left";
import {
  fetchRxRfq,
  rxRfqKeys,
  setStatus,
  type QuoteListItem,
  type RxRfqRecord,
} from "./api";
import { draftOf, whatIsMissing } from "./draft";
import { useExtendDeadline } from "./extend-deadline";
import { fetchQuotes, type QuoteRecord } from "./quotes/api";
import { publishQuestion } from "./publish-question";
import { QuotesReceived } from "./quotes-received";
import { RequestBody, RequestFacts } from "./request-body";
import { requestHtml } from "./utils/request-pdf";

interface OpenRequest {
  record: RecordView | null;
  /** Loading, failed or gone, in place of the record. */
  state?: ReactNode;
}

/** The open request: what is shown and what this person can do with it. */
export function useRequest(id: string | undefined): OpenRequest {
  const request = useQuery({
    queryKey: rxRfqKeys.one(id ?? ""),
    queryFn: ({ signal }) => fetchRxRfq(id ?? "", signal),
    enabled: !!id,
  });
  const quotes = useQuery({
    queryKey: rxRfqKeys.quotes(id ?? ""),
    queryFn: ({ signal }) => fetchQuotes(id ?? "", signal),
    enabled: !!id,
  });
  const mine = useMine();
  const theirs = useSupplierActions(request.data, quotes.data ?? []);
  const own = useOwnerActions(request.data, quotes.data ?? []);

  if (!id) return { record: null };
  if (!request.data || isGone(request.error)) {
    if (!request.error) return { record: null, state: <RecordSkeleton /> };
    const error = toAppError(request.error);
    return {
      record: null,
      state:
        error.kind === "not-found" ? (
          <StateView
            icon="file-search-outline"
            title="This RxRFQ isn't open to you"
            text="It was closed or deleted, or it was never shared with your facility."
            action={{ label: "Back to RxRFQs", kind: "outline", onPress: () => router.replace("/rfqs" as Href) }}
          />
        ) : (
          <ErrorView error={error} onRetry={() => void request.refetch()} />
        ),
    };
  }

  const { data } = request;
  const isOwn = isMine(mine, data.createdBy, data.facilityId);
  const { actions, note, extra } = isOwn ? own : theirs;
  return {
    record: {
      code: data.code,
      title: data.title,
      place: [data.facilityName, data.facilityLocation].filter(Boolean).join(", "),
      when: data.publishedAt ? `Posted ${timeAgoInText(data.publishedAt)}` : "Not published yet",
      status: <StatusTag of="rxrfq" value={data.status} />,
      actions,
      note,
      lead:
        !isOwn || data.status === "draft" ? null : quotes.data ? (
          <QuotesReceived request={data} quotes={quotes.data} />
        ) : quotes.error ? (
          <Banner
            tone="red"
            icon="alert-circle-outline"
            title="The quotes didn't load."
            action={{ label: "Try again", onPress: () => void quotes.refetch() }}
          />
        ) : null,
      aside: <RequestFacts request={data} isMine={isOwn} />,
      body: (
        <>
          <RequestBody request={data} />
          {extra}
        </>
      ),
    },
  };
}

interface Part {
  actions: PageAction[];
  note: ReactNode;
  extra?: ReactNode;
}

const NOTHING: Part = { actions: [], note: null };

/** Print and share are the same for everyone. */
function commonActions(request: RxRfqRecord, canPrint: boolean, quotes?: QuoteListItem[]): PageAction[] {
  return [
    ...(canPrint
      ? [
          {
            label: "Print",
            icon: "printer-outline",
            kind: "icon",
            onPress: () => printOrExportPdf(requestHtml(request, quotes), request.code),
          } satisfies PageAction,
        ]
      : []),
    {
      label: "Share",
      icon: "share-outline",
      kind: "icon",
      onPress: () =>
        shareText(`${request.code}, ${request.title}`, [
          request.facilityName,
          `Quotes due ${formatDateTime(request.deadline)}`,
        ]),
    },
  ];
}

/** For everyone who didn't ask: read it, keep it, quote on it. */
function useSupplierActions(request: RxRfqRecord | undefined, quotes: QuoteRecord[]): Part {
  const me = useMe();
  const mine = useMine();
  const bookmark = useBookmark("rxrfq", request?.id ?? "", {
    code: request?.code,
    title: request?.title ?? "",
    subtitle: request?.facilityName,
    status: request?.status,
  });
  if (!request) return NOTHING;

  const message = messageFacility(me, { id: request.facilityId, name: request.facilityName }, linkRequest(request));
  // An admin is given everyone's quotes. Only their own facility's count here.
  const sent = quotes.find((quote) => isMine(mine, quote.createdBy, quote.vendorId));
  const isOpen = request.status === "published" && !request.isRemoved;
  const lockedReason = request.isRemoved
    ? "This request was taken down"
    : !isOpen
      ? "This request is closed for quotes"
      : can(me, "rxrfq.respond")
        ? undefined
        : "Only verified pharmacists can send quotes";

  return {
    actions: [
      ...commonActions(request, can(me, "print.export")),
      ...(message ? [message] : []),
      ...sendInChat(me, linkRequest(request)),
      {
        label: bookmark.isOn ? "Remove bookmark" : "Bookmark",
        icon: bookmark.isOn ? "bookmark" : "bookmark-outline",
        kind: "icon",
        isOn: bookmark.isOn,
        onPress: bookmark.toggle,
      },
      ...(sent
        ? []
        : [
            {
              label: "Send quote",
              icon: "send-outline",
              kind: "main",
              lockedReason,
              onPress: () => router.push(`/rfqs/send?id=${request.id}` as Href),
            } satisfies PageAction,
          ]),
    ],
    note: (
      <>
        {sent && !sent.itemCount ? (
          <Banner
            tone="amber"
            icon="alert-circle-outline"
            title="Your quote has no items yet"
            text="Sending it stopped halfway."
            action={{ label: "Finish it", onPress: () => router.push(`/rfqs/send?id=${request.id}` as Href) }}
            isTall
          />
        ) : sent ? (
          <Banner
            tone="green"
            icon="check-circle-outline"
            title={`You quoted ${formatCurrency(sent.total, sent.currency)}`}
            text={`Sent ${formatDate(sent.submittedAt ?? sent.createdAt)}.`}
            action={{ label: "See it", onPress: () => router.push(`/rfqs/quote?id=${sent.id}` as Href) }}
            isTall
          />
        ) : null}
        {request.status === "published" || request.status === "expired" ? <TimeLeftBanner deadline={request.deadline} /> : null}
      </>
    ),
  };
}

type Step = "published" | "closed" | "cancelled";

const DONE: Record<Step, string> = {
  published: "RxRFQ published",
  closed: "Closed for quotes",
  cancelled: "RxRFQ cancelled",
};

/** For whoever asked, and their colleagues: what comes next, by where the request stands. */
function useOwnerActions(request: RxRfqRecord | undefined, quotes: QuoteRecord[]): Part {
  const me = useMe();
  const client = useQueryClient();
  const extending = useExtendDeadline(request);
  const refresh = () => client.invalidateQueries({ queryKey: rxRfqKeys.all });
  const change = useMutation({ mutationFn: (save: () => Promise<void>) => save(), onSuccess: refresh });
  if (!request) return NOTHING;

  const go = async (step: Step): Promise<void> => {
    try {
      await change.mutateAsync(() => setStatus(request, step));
      toast.success(DONE[step]);
    } catch (error) {
      toast.error(toAppError(error).message, { label: "Try again", onPress: () => void go(step) });
    }
  };
  const ask = async (step: Step, question: Parameters<typeof confirm>[0]) => {
    if (await confirm(question)) await go(step);
  };

  const isOver = timeLeft(request.deadline).state === "over";
  const count = quotes.length;
  const some = `${count} ${count === 1 ? "quote" : "quotes"}`;
  const isReady = request.status !== "draft" || !Object.keys(whatIsMissing(draftOf(request))).length;
  const edit: PageAction = {
    label: "Edit draft",
    icon: "pencil-outline",
    // Finishing it comes first, as long as something is missing.
    kind: isReady ? "outline" : "main",
    onPhone: "bar",
    onPress: () => router.push(`/rfqs/new?id=${request.id}` as Href),
  };
  const publish: PageAction = {
    label: "Publish",
    icon: "earth",
    kind: "main",
    busyLabel: "Publishing",
    onPress: () => ask("published", publishQuestion(request.scope)),
  };
  const extend: PageAction = {
    label: "Extend deadline",
    icon: "clock-plus-outline",
    kind: request.status === "expired" && !count ? "main" : "menu",
    onPress: extending.ask,
  };
  const close: PageAction = {
    label: "Close for quotes",
    icon: "lock-outline",
    kind: "menu",
    onPress: () =>
      ask("closed", {
        title: "Close for quotes?",
        message: `Suppliers can't send any more. You keep the ${count ? some : "request"}, and can open it again.`,
        confirmLabel: "Close it",
      }),
  };
  const reopen: PageAction = {
    label: "Open again",
    icon: "lock-open-outline",
    kind: "menu",
    onPress: () => (isOver ? extending.ask() : go("published")),
  };
  const cancel: PageAction = {
    label: request.status === "draft" ? "Discard draft" : "Cancel this RxRFQ",
    icon: "cancel",
    kind: "menu",
    isDanger: true,
    onPress: () =>
      ask("cancelled", {
        title: request.status === "draft" ? "Discard this draft?" : "Cancel this RxRFQ?",
        message:
          request.status === "draft"
            ? "It moves to your cancelled requests and can't be published any more."
            : count
              ? `It leaves the market for good, with the ${some} you received.`
              : "It leaves the market for good.",
        confirmLabel: request.status === "draft" ? "Discard draft" : "Cancel RxRFQ",
        cancelLabel: "Keep it",
        destructive: true,
      }),
  };

  // One quote needs no comparing.
  const choose: PageAction[] = count
    ? [
        {
          label: count === 1 ? "See the quote" : "Compare quotes",
          icon: "scale-balance",
          kind: "main",
          onPress: () => router.push((count === 1 ? `/rfqs/quote?id=${quotes[0].id}` : `/rfqs/compare?id=${request.id}`) as Href),
        },
      ]
    : [];
  const steps: Partial<Record<RxRfqRecord["status"], PageAction[]>> = {
    draft: isReady ? [edit, publish, cancel] : [edit, cancel],
    published: [...choose, extend, close, cancel],
    expired: [...choose, extend, close, cancel],
    closed: [...choose, reopen, cancel],
    awarded: count > 1 ? [{ ...choose[0], kind: "outline" }] : [],
  };

  return {
    actions: [
      ...commonActions(request, can(me, "print.export"), quotes),
      ...(request.status === "published" ? sendInChat(me, linkRequest(request)) : []),
      ...(request.isRemoved ? [] : (steps[request.status] ?? [])),
    ],
    note: (
      <>
        {request.isRemoved ? (
          <Banner
            tone="red"
            icon="alert-circle-outline"
            title="An admin took this down"
            text={request.removedReason ?? "Contact support to ask why."}
            isTall
          />
        ) : null}
        {request.status === "awarded" ? (
          <Banner
            tone="green"
            icon="trophy-outline"
            title={`Awarded to ${quotes.find((quote) => quote.id === request.awardedQuoteId)?.vendorName ?? "a supplier"}`}
            text={request.awardedAt ? formatDate(request.awardedAt) : undefined}
            isTall
          />
        ) : request.status === "published" || request.status === "expired" ? (
          <TimeLeftBanner deadline={request.deadline} note={count ? `${some} in.` : undefined} />
        ) : null}
      </>
    ),
    extra: extending.sheet,
  };
}
