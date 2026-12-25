import React, { useMemo } from "react";
import { router } from "expo-router";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { CLAIM_STATUS_META } from "@/features/donations/components/claim-status-meta";
import { STATUS_META } from "@/features/donations/components/donation-status-meta";
import { useDonationStore } from "@/features/donations/hooks/use-donation-data";
import HistoryScreen, { type HistoryEntry } from "@/features/history/components/history-screen";

const KINDS = [
  { key: "given", label: "Given" },
  { key: "claimed", label: "Claimed" },
];

const countItems = (count: number) => `${count} item${count === 1 ? "" : "s"}`;

export default function DonationHistoryScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const donations = useDonationStore((state) => state.donations);
  const responses = useDonationStore((state) => state.myResponses);
  const isLoading = useDonationStore((state) => state.isLoading);
  const fetchMyResponses = useDonationStore((state) => state.fetchMyResponses);

  const entries = useMemo<HistoryEntry[]>(() => {
    if (!userId) return [];
    const donationById = new Map(donations.map((donation) => [donation.id, donation]));
    const given = donations
      .filter((donation) => donation.createdBy === userId)
      .map<HistoryEntry>((donation) => ({
        id: donation.id,
        kind: "given",
        icon: "gift-outline",
        title: donation.code,
        subtitle: `You donated · ${donation.facilityName} · ${countItems(donation.donatedItems.length)}`,
        date: donation.createdAt,
        status: donation.isRemoved ? { label: "Removed", tone: "error" } : STATUS_META[donation.status],
        onPress: () => router.push({ pathname: "/donations/donation-details", params: { id: donation.id } }),
      }));
    const claimed = responses
      .filter((response) => response.createdBy === userId && !response.isRemoved)
      .map<HistoryEntry>((response) => {
        const donation = donationById.get(response.donationId);
        const items = countItems(response.items.length);
        return {
          id: response.id,
          kind: "claimed",
          icon: "hand-heart-outline",
          title: donation?.code ?? "Donation no longer available",
          subtitle: donation ? `You claimed · ${donation.facilityName} · ${items}` : `You claimed · ${items}`,
          date: response.createdAt,
          status: CLAIM_STATUS_META[response.status],
          onPress: donation
            ? () => router.push({ pathname: "/donations/donation-market-details", params: { id: donation.id } })
            : undefined,
        };
      });
    return [...given, ...claimed];
  }, [userId, donations, responses]);

  return (
    <HistoryScreen
      title="Donation history"
      subtitle="Donations you've given and claimed"
      kinds={KINDS}
      entries={entries}
      load={fetchMyResponses}
      isLoading={isLoading}
      emptyIcon="gift-outline"
      emptyMessage="No donation activity here yet."
    />
  );
}
