import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { toAppError } from "@/lib/app-error";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Page } from "@/shared/layout/page";
import { WorkTable } from "@/shared/layout/work-table";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { printOrExportPdf } from "@/shared/utils/pdf";
import { fetchRxRfq, rxRfqKeys, type RxRfqRecord } from "../api";
import { useExtendDeadline } from "../extend-deadline";
import { requestHtml } from "../utils/request-pdf";
import { fetchQuotes, fetchPastAwards, type QuoteRecord } from "./api";
import { CompareTable } from "./compare-table";
import { ItemCards, SupplierCards } from "./compare-cards";
import { canAward, compareQuotes } from "./comparison";
import { useAward } from "./use-award";

/** /rfqs/compare?id= for the people who asked. */
export function CompareScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <FeatureGate feature="RxRFQ" title="Compare quotes">
      <Load id={id ?? ""} />
    </FeatureGate>
  );
}

const InPage = ({ children }: { children: ReactNode }) => (
  <Page title="Compare quotes" back={{ label: "RxRFQs", href: "/rfqs" as Href }}>
    {children}
  </Page>
);

function Load({ id }: { id: string }) {
  const mine = useMine();
  const request = useQuery({ queryKey: rxRfqKeys.one(id), queryFn: ({ signal }) => fetchRxRfq(id, signal), enabled: !!id });
  const quotes = useQuery({
    queryKey: rxRfqKeys.quotes(id),
    queryFn: ({ signal }) => fetchQuotes(id, signal),
    enabled: !!id,
  });
  const back = { label: "Back to RxRFQs", kind: "outline", onPress: () => router.replace("/rfqs" as Href) } as const;

  if (request.data && quotes.data) {
    if (isMine(mine, request.data.createdBy, request.data.facilityId)) {
      return <Compare request={request.data} quotes={quotes.data} />;
    }
    return (
      <InPage>
        <StateView icon="lock-outline" title="These quotes aren't yours to see" text="Only the facility that asked can compare them." action={back} />
      </InPage>
    );
  }
  const failed = request.error ?? quotes.error;
  const error = failed ? toAppError(failed) : null;
  return (
    <InPage>
      {!id || error?.kind === "not-found" ? (
        <StateView icon="file-search-outline" title="This RxRFQ isn't open to you" text="It was deleted, or it isn't from your facility." action={back} />
      ) : error ? (
        <ErrorView
          error={error}
          onRetry={() => {
            void request.refetch();
            void quotes.refetch();
          }}
        />
      ) : (
        <RecordSkeleton />
      )}
    </InPage>
  );
}

type View2 = "supplier" | "item";

function Compare({ request, quotes }: { request: RxRfqRecord; quotes: QuoteRecord[] }) {
  const me = useMe();
  const mine = useMine();
  const past = useQuery({
    queryKey: rxRfqKeys.pastAwards(mine),
    queryFn: ({ signal }) => fetchPastAwards(mine, signal),
  });
  const [view, setView] = useState<View2>("supplier");
  const award = useAward(request);
  const extending = useExtendDeadline(request);
  const comparison = compareQuotes(request.items, quotes);
  const isOpen = canAward(request);
  const onAward = isOpen ? award : undefined;
  const count = `${quotes.length} ${quotes.length === 1 ? "quote" : "quotes"} for ${request.items.length} ${request.items.length === 1 ? "item" : "items"}`;

  const aboutOf = (quote: QuoteRecord) => {
    const wins = past.data?.[quote.vendorId];
    const known = !past.data ? null : wins ? `${wins} past ${wins === 1 ? "award" : "awards"}` : "new to you";
    return [quote.isVerified ? "Verified" : "Not verified", known].filter(Boolean).join(", ");
  };

  return (
    <WorkTable
      page={{
        title: request.code,
        subtitle: count,
        back: { label: "RxRFQs", href: `/rfqs/record?view=mine&id=${request.id}` as Href },
        status: <StatusTag of="rxrfq" value={request.status} />,
        actions: [
          ...(isOpen && request.status !== "closed"
            ? [{ label: "Extend deadline", icon: "clock-plus-outline", only: "pc", onPress: extending.ask } as const]
            : []),
          ...(can(me, "print.export")
            ? [
                {
                  label: "Print",
                  icon: "printer-outline",
                  kind: "icon",
                  onPress: () => printOrExportPdf(requestHtml(request, quotes), request.code),
                } as const,
              ]
            : []),
        ],
      }}
      tools={
        <>
          <OnLarge>
            <View className="mr-auto min-w-0 shrink">
              <Text kind="section" role="heading" aria-level={2} className="!text-[20px] !leading-7">
                {request.title}
              </Text>
              <Text tone="faint">A tick marks the lowest price for each item. Alternatives and smaller quantities don&apos;t count.</Text>
            </View>
          </OnLarge>
          <OnPhone>
            {isOpen && request.status !== "closed" ? (
              <TimeLeftBanner deadline={request.deadline} action={{ label: "Extend", onPress: extending.ask }} />
            ) : null}
            <ViewTabs<View2>
              label="Show"
              value={view}
              onChange={setView}
              views={[
                { value: "supplier", label: "By supplier" },
                { value: "item", label: "By item" },
              ]}
            />
          </OnPhone>
        </>
      }
    >
      {quotes.length ? (
        <>
          <OnLarge>
            <CompareTable request={request} comparison={comparison} aboutOf={aboutOf} onAward={onAward} />
          </OnLarge>
          <OnPhone>
            {view === "supplier" ? (
              <SupplierCards request={request} comparison={comparison} onAward={onAward} />
            ) : (
              <ItemCards rows={comparison.rows} />
            )}
          </OnPhone>
        </>
      ) : (
        <StateView icon="email-outline" title="No quotes yet" text="You get a notification when one arrives." />
      )}
      {extending.sheet}
    </WorkTable>
  );
}
