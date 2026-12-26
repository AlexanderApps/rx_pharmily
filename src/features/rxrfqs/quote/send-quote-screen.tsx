import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView, type StateViewProps } from "@/shared/ui/state-view";
import { fetchRxRfq, rxRfqKeys, type RxRfqRecord } from "../api";
import { fetchQuotes } from "../quotes/api";
import { draftKey, readDraft, useQuoteDrafts } from "./drafts-store";
import { QuoteItemPage, QuoteItemsPage, QuoteTermsPage } from "./phone-pages";
import { matchRequest, newQuote, type QuoteDraft } from "./quote-draft";
import { QuoteTable } from "./quote-table";
import { useQuote } from "./use-quote";

/** /rfqs/send?id= is the whole quote on a PC. A phone adds &item= for one item and &step=terms for the end. */
export function SendQuoteScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="RxRFQ" title="Send quote">
      <Load id={id ?? ""} />
    </FeatureGate>
  );
}

function Notice({ id, ...state }: StateViewProps & { id: string }) {
  const href = (id ? `/rfqs/record?id=${id}` : "/rfqs") as Href;
  return (
    <Page title="Send quote" back={{ label: "RxRFQs", href }}>
      <StateView action={{ label: id ? "Back to the request" : "Back to RxRFQs", kind: "outline", onPress: () => router.replace(href) }} {...state} />
    </Page>
  );
}

const Loading = () => (
  <Page title="Send quote" back={{ label: "RxRFQs", href: "/rfqs" as Href }}>
    <RecordSkeleton />
  </Page>
);

/** Why this person can't quote on it, or everything the form needs. */
function Load({ id }: { id: string }) {
  const me = useMe();
  const key = draftKey(me.id, id);
  const request = useQuery({ queryKey: rxRfqKeys.one(id), queryFn: ({ signal }) => fetchRxRfq(id, signal), enabled: !!id });
  const quotes = useQuery({ queryKey: rxRfqKeys.quotes(id), queryFn: ({ signal }) => fetchQuotes(id, signal), enabled: !!id });
  const draft = useQuoteDrafts((state) => state.drafts[key]);
  // What was kept on this device from an earlier visit, looked up once.
  const [kept, setKept] = useState<QuoteDraft | null | undefined>(() => draft);
  useEffect(() => {
    let isHere = true;
    void readDraft(key).then((found) => isHere && setKept((before) => before ?? found));
    return () => {
      isHere = false;
    };
  }, [key]);

  // One that stopped halfway is still this draft's own, so it doesn't count as quoted.
  const quotedBy = (quotes.data ?? []).filter((quote) => quote.id !== (draft ?? kept)?.id).map((quote) => quote.vendorId);
  const others = me.facilities.filter((facility) => facility.id !== request.data?.facilityId);
  const facilities = others.filter((facility) => !quotedBy.includes(facility.id));

  const isLoaded = !!request.data && !!quotes.data && kept !== undefined;
  // Once only: after sending the draft is gone, and must not come back while this page closes.
  const isStarted = useRef(!!draft);
  const canStart = isLoaded && !!facilities.length;
  useEffect(() => {
    if (!canStart || isStarted.current || !request.data) return;
    isStarted.current = true;
    if (!useQuoteDrafts.getState().drafts[key]) {
      const ids = facilities.map((facility) => facility.id);
      const mine = kept && (!kept.facilityId || ids.includes(kept.facilityId)) ? matchRequest(kept, request.data) : null;
      useQuoteDrafts.getState().set(key, mine ?? newQuote(request.data, ids));
    }
  }, [canStart, request.data, facilities, kept, key]);

  if (!id) return <Notice id="" icon="file-search-outline" title="No request chosen" text="Open a request first, then send your quote from there." />;
  const failed = request.error ?? quotes.error;
  if (failed && !isLoaded) {
    const error = toAppError(failed);
    if (error.kind === "not-found") {
      return <Notice id="" icon="file-search-outline" title="This RxRFQ isn't open to you" text="It was closed or deleted, or it was never shared with your facility." />;
    }
    return (
      <Page title="Send quote" back={{ label: "RxRFQs", href: "/rfqs" as Href }}>
        <ErrorView
          error={error}
          onRetry={() => {
            void request.refetch();
            void quotes.refetch();
          }}
        />
      </Page>
    );
  }
  if (!isLoaded) return <Loading />;
  if (!can(me, "rxrfq.respond")) {
    return <Notice id={id} icon="lock-outline" title="You can't send quotes yet" text="Only verified pharmacists can send quotes." />;
  }
  if (request.data.status !== "published" || request.data.isRemoved) {
    return <Notice id={id} icon="lock-outline" title="This request is closed for quotes" text="Its deadline has passed, or they closed it." />;
  }
  if (!me.facilities.length) {
    return <Notice id={id} icon="domain" title="Join a facility first" text="A quote is always from a facility. Ask yours to add you, or register it from your account." />;
  }
  if (!others.length) {
    return <Notice id={id} icon="domain" title="This is your own request" text="Your facility asked for it, so it can't quote on it." />;
  }
  if (!facilities.length) {
    return <Notice id={id} icon="check-circle-outline" tone="blue" title="Your facility already sent a quote" text="You can see it on the request." />;
  }
  if (!draft) return <Loading />;
  return <Quote request={request.data} draft={draft} facilities={facilities} />;
}

function Quote({ request, draft, facilities }: { request: RxRfqRecord; draft: QuoteDraft; facilities: { id: string; name: string }[] }) {
  const { item, step } = useLocalSearchParams<{ item?: string; step?: string }>();
  const [isTried, setIsTried] = useState(false);
  const form = useQuote({ request, draft, facilities, isTried, onTried: () => setIsTried(true) });
  if (useLayout() !== "phone") return <QuoteTable form={form} />;
  if (step === "terms") return <QuoteTermsPage form={form} />;
  const asked = request.items.find((one) => one.id === item);
  const line = draft.lines.find((one) => one.itemId === item);
  return asked && line ? <QuoteItemPage key={asked.id} form={form} item={asked} line={line} /> : <QuoteItemsPage form={form} />;
}
