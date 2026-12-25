import React, { useMemo } from "react";
import { router } from "expo-router";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import HistoryScreen, { type HistoryEntry } from "@/features/history/components/history-screen";
import { RESPONSE_STATUS_META } from "@/features/rxrfqs/components/response-status-meta";
import { STATUS_META } from "@/features/rxrfqs/components/rxrfq-status-meta";
import { useRxRfqsStore } from "@/features/rxrfqs/hooks/use-rxrfq-data";
import { formatCurrency } from "@/shared/utils/format";

const KINDS = [
  { key: "requests", label: "Requests" },
  { key: "quotes", label: "Quotes" },
];

export default function RfqHistoryScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const requests = useRxRfqsStore((state) => state.rxrfqMarketPlace);
  // Same RFQs with the facility name already resolved.
  const cards = useRxRfqsStore((state) => state.rxrfqs);
  const responses = useRxRfqsStore((state) => state.rxrfqResponses);
  const isLoading = useRxRfqsStore((state) => state.isLoading);
  const fetchMyResponses = useRxRfqsStore((state) => state.fetchMyResponses);

  const entries = useMemo<HistoryEntry[]>(() => {
    if (!userId) return [];
    const cardById = new Map(cards.map((card) => [card.id, card]));
    const sent = requests
      .filter((rfq) => rfq.createdBy === userId)
      .map<HistoryEntry>((rfq) => ({
        id: rfq.id,
        kind: "requests",
        icon: "file-document-outline",
        title: rfq.code,
        subtitle: `You requested · ${rfq.productCount} item${rfq.productCount === 1 ? "" : "s"} · ${rfq.responseCount} response${rfq.responseCount === 1 ? "" : "s"}`,
        date: rfq.createdAt,
        status: rfq.isRemoved ? { label: "Removed", tone: "error" } : STATUS_META[rfq.status],
        onPress: () => router.push({ pathname: "/rfqs/rxrfq-details-screen", params: { id: rfq.id } }),
      }));
    // The store also holds other facilities' quotes on your own requests.
    const quoted = responses
      .filter((response) => response.createdBy === userId && !response.isRemoved)
      .map<HistoryEntry>((response) => {
        const card = cardById.get(response.rfqId);
        return {
          id: response.id,
          kind: "quotes",
          icon: "file-send-outline",
          title: card?.code ?? "RxRFQ",
          subtitle: card ? `You quoted · ${card.facilityName}` : "You quoted",
          date: response.submittedAt ?? response.createdAt,
          status: RESPONSE_STATUS_META[response.status],
          value: formatCurrency(response.grandTotal, response.currency),
          onPress: () => router.push({ pathname: "/rfqs/response-details", params: { id: response.id } }),
        };
      });
    return [...sent, ...quoted];
  }, [userId, requests, cards, responses]);

  return (
    <HistoryScreen
      title="RFQs and quotes"
      subtitle="Requests you've sent and quotes you've submitted"
      kinds={KINDS}
      entries={entries}
      load={fetchMyResponses}
      isLoading={isLoading}
      emptyIcon="file-document-outline"
      emptyMessage="No RxRFQ activity here yet."
    />
  );
}
