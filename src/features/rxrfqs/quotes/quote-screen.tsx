import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { toAppError } from "@/lib/app-error";
import { FormPage } from "@/shared/layout/form-page";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { Banner } from "@/shared/ui/banner";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { printOrExportPdf } from "@/shared/utils/pdf";
import { fetchRxRfq, rxRfqKeys, type RxRfqRecord } from "../api";
import { fetchQuote, type QuoteRecord } from "./api";
import { canAward, outcomeOf } from "./comparison";
import { quoteHtml } from "./quote-pdf";
import { QuoteHead, QuoteItems, QuoteNote, QuoteSupplier, QuoteTerms, QuoteTotal } from "./quote-view";
import { useAward } from "./use-award";

/** /rfqs/quote?id= for the supplier who sent it and the people who received it. */
export function QuoteScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="RxRFQ" title="Quote">
      <Load id={id ?? ""} />
    </FeatureGate>
  );
}

const InPage = ({ children }: { children: ReactNode }) => (
  <Page title="Quote" back={{ label: "RxRFQs", href: "/rfqs" as Href }}>
    {children}
  </Page>
);

function Load({ id }: { id: string }) {
  const quote = useQuery({ queryKey: rxRfqKeys.quote(id), queryFn: ({ signal }) => fetchQuote(id, signal), enabled: !!id });
  const requestId = quote.data?.requestId ?? "";
  const request = useQuery({
    queryKey: rxRfqKeys.one(requestId),
    queryFn: ({ signal }) => fetchRxRfq(requestId, signal),
    enabled: !!requestId,
  });
  // A supplier may not see a request once it closes. Their own quote still opens, without it.
  const isGone = !!request.error && toAppError(request.error).kind === "not-found";
  if (quote.data && (request.data || isGone)) return <Quote quote={quote.data} request={request.data ?? null} />;

  const failed = quote.error ?? request.error;
  const error = failed ? toAppError(failed) : null;
  return (
    <InPage>
      {!id || error?.kind === "not-found" ? (
        <StateView
          icon="file-search-outline"
          title="This quote isn't yours to see"
          text="Only the supplier who sent it and the facility that asked can open it."
          action={{ label: "Back to RxRFQs", kind: "outline", onPress: () => router.replace("/rfqs" as Href) }}
        />
      ) : error ? (
        <ErrorView
          error={error}
          onRetry={() => {
            void quote.refetch();
            if (requestId) void request.refetch();
          }}
        />
      ) : (
        <RecordSkeleton />
      )}
    </InPage>
  );
}

function Quote({ quote, request }: { quote: QuoteRecord; request: RxRfqRecord | null }) {
  const me = useMe();
  const mine = useMine();
  const award = useAward(request);
  // Someone in both facilities received it, so that comes first.
  const isAsker = !!request && isMine(mine, request.createdBy, request.facilityId);
  const isOwn = !isAsker && isMine(mine, quote.createdBy, quote.vendorId);
  const outcome = outcomeOf(quote, request);
  // "Sent" is the supplier's word for it.
  const tag =
    isAsker && outcome === "submitted" ? (
      <Tag label="Received" tone="blue" icon="email-outline" />
    ) : (
      <StatusTag of="quote" value={outcome} />
    );
  const requestHref = `/rfqs/record?id=${quote.requestId}${isAsker ? "&view=mine" : isOwn ? "&view=quotes" : ""}` as Href;

  const actions: PageAction[] = [
    ...(can(me, "print.export")
      ? [
          {
            label: "Print",
            icon: "printer-outline",
            kind: "icon",
            onPress: () => printOrExportPdf(quoteHtml(quote, request), `Quote ${request?.code ?? ""}`.trim()),
          } satisfies PageAction,
        ]
      : []),
    ...(isAsker && canAward(request)
      ? [{ label: "Award", icon: "trophy-outline", kind: "main", busyLabel: "Awarding", onPress: () => award(quote) } satisfies PageAction]
      : request && !isAsker
        ? [
            {
              label: "See the request",
              icon: "file-document-outline",
              onPhone: "bar",
              onPress: () => router.push(requestHref),
            } satisfies PageAction,
          ]
        : []),
  ];

  return (
    <FormPage
      page={{
        title: isOwn ? "Your quote" : quote.vendorName,
        back: { label: request?.code ?? "RxRFQs", href: request ? requestHref : ("/rfqs?view=quotes" as Href) },
        status: tag,
        actions,
      }}
      aside={
        <>
          <QuoteTotal quote={quote} />
          <QuoteTerms quote={quote} />
          {isOwn ? null : <QuoteSupplier quote={quote} />}
        </>
      }
    >
      <OnPhone>
        <View className="gap-1">
          <QuoteHead quote={quote} tag={tag} />
          <Text tone="quiet">{forWhat(request)}</Text>
        </View>
      </OnPhone>
      <OnLarge>
        <View>
          <Text kind="section" role="heading" aria-level={2} className="!text-[20px] !leading-7">
            {quote.vendorName}
          </Text>
          <Text tone="faint">{forWhat(request)}</Text>
        </View>
      </OnLarge>
      {quote.isRemoved ? (
        <Banner tone="red" icon="alert-circle-outline" title="An admin took this quote down." text="Contact support to ask why." />
      ) : outcome === "accepted" ? (
        <Banner tone="green" icon="trophy-outline" title={isOwn ? "Your quote won." : "This quote won."} />
      ) : outcome === "rejected" && isOwn ? (
        <Banner tone="grey" icon="information-outline" title="They chose another supplier." />
      ) : null}
      <QuoteItems quote={quote} asked={request?.items ?? null} />
      <QuoteNote quote={quote} isOwn={isOwn} />
    </FormPage>
  );
}

const forWhat = (request: RxRfqRecord | null) =>
  request ? `For ${request.code}, ${request.title}` : "For a request that isn't shown to suppliers any more";
