import React, { useEffect, useMemo } from "react";
import { View, FlatList, ScrollView, Platform } from "react-native";
import { router, Redirect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/shared/hooks/use-theme";
import ScreenHeader from "@/shared/components/screen-header";
import EmptyState from "@/shared/components/empty-state";
import ListSkeleton from "@/shared/components/list-skeleton";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { isAdminRole } from "@/features/auth/types/auth.types";
import { useRxLinkStore } from "@/features/rxlink/hooks/use-rxlink-data";
import RxLinkRequestCard from "@/features/rxlink/components/rxlink-request-card";
import RxLinkRequestTable from "@/features/rxlink/components/rxlink-request-table";
import RxLinkRequestPanel from "@/features/rxlink/components/rxlink-request-panel";
import { STATUS_META } from "@/features/rxlink/components/rxlink-status-meta";
import type { RxLinkStatus } from "@/features/rxlink/types/rxlink.types";
import PageHeader from "@/shared/components/page-header";
import MaxWidthLayout from "@/shared/components/max-width-layout";
import FilterBar from "@/shared/components/filter-bar";
import SidePanelLayout from "@/shared/components/side-panel";
import PanelButton from "@/shared/components/panel-button";
import Badge from "@/shared/components/badge";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";

const STATUS_FILTERS: { value: "all" | RxLinkStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: STATUS_META.pending.label },
  { value: "acknowledged", label: STATUS_META.acknowledged.label },
  { value: "responded", label: STATUS_META.responded.label },
  { value: "rejected", label: STATUS_META.rejected.label },
  { value: "resolved", label: STATUS_META.resolved.label },
];

export default function AdminRxLinkRequestsScreen() {
  const { colors } = useTheme();
  const isAdmin = useAuthStore((state) => isAdminRole(state.profile?.accountRole));

  const requests = useRxLinkStore((state) => state.requests);
  const isLoading = useRxLinkStore((state) => state.isLoading);
  const fetchRequests = useRxLinkStore((state) => state.fetchRequests);

  useEffect(() => {
    fetchRequests();
  }, []);

  // Every open request first, oldest first (so the queue reads like a
  // to-do list, not a reverse-chronological feed), then handled ones
  // trailing behind for reference. "Handled" now means the two
  // terminal states (rejected, resolved) — a request where only one
  // side has closed still counts as open, correctly, since status only
  // becomes 'resolved' once both sides have.
  const sorted = useMemo(() => {
    const open = requests
      .filter((r) => r.status !== "rejected" && r.status !== "resolved")
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const handled = requests
      .filter((r) => r.status === "rejected" || r.status === "resolved")
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return [...open, ...handled];
  }, [requests]);

  // --- Web table layout (regular and above only) -------------------------
  // Native and compact web keep the card list below, untouched. The row open
  // in the side panel lives in the URL (?selected=<id>).
  const breakpoint = useBreakpoint();
  const useWebTableLayout = Platform.OS === "web" && breakpoint !== "compact";
  const { selected } = useLocalSearchParams<{ selected?: string }>();
  const [statusFilter, setStatusFilter] = React.useState<"all" | RxLinkStatus>("all");
  const [query, setQuery] = React.useState("");

  const displayRequests = useMemo(() => {
    if (!useWebTableLayout) return sorted;
    const q = query.trim().toLowerCase();
    return sorted.filter(
      (r) =>
        (statusFilter === "all" || r.status === statusFilter) &&
        (!q || r.code.toLowerCase().includes(q) || r.createdByName.toLowerCase().includes(q)),
    );
  }, [sorted, statusFilter, query, useWebTableLayout]);

  // Looked up in the unfiltered queue so a filter change never closes the panel.
  const selectedRequest = useMemo(
    () => (selected ? (requests.find((r) => r.id === selected) ?? null) : null),
    [selected, requests],
  );
  const openRequest = (id: string) =>
    router.push({ pathname: "/rxlink/request-details", params: { id } });
  const closePanel = React.useCallback(() => router.setParams({ selected: undefined }), []);

  if (!isAdmin) {
    return <Redirect href="/(tabs)/account" />;
  }

  if (useWebTableLayout) {
    const filterLabel = STATUS_FILTERS.find((f) => f.value === statusFilter)?.label ?? "";
    const activeFilters = [
      ...(statusFilter !== "all"
        ? [{ key: "status", label: `Status: ${filterLabel}`, onRemove: () => setStatusFilter("all") }]
        : []),
      ...(query.trim()
        ? [{ key: "search", label: `Search: ${query.trim()}`, onRemove: () => setQuery("") }]
        : []),
    ];
    const meta = selectedRequest ? STATUS_META[selectedRequest.status] : null;

    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
        <PageHeader
          title="RxLink Requests"
          subtitle={`${requests.filter((r) => r.status === "pending").length} awaiting response`}
          breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "RxLink Requests" }]}
          contentSize="wide"
        />
        <SidePanelLayout
          open={!!selectedRequest}
          onClose={closePanel}
          title={selectedRequest?.code ?? ""}
          subtitle={selectedRequest ? `from ${selectedRequest.createdByName}` : undefined}
          headerAccessory={
            meta ? <Badge label={meta.label} icon={meta.icon} tone={meta.tone} size="sm" /> : undefined
          }
          panel={selectedRequest ? <RxLinkRequestPanel request={selectedRequest} /> : null}
          footer={
            selectedRequest ? (
              <PanelButton
                label="Open request"
                icon="open-in-new"
                onPress={() => openRequest(selectedRequest.id)}
              />
            ) : undefined
          }
        >
          <View style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12 }}>
              <MaxWidthLayout size="wide">
                <FilterBar
                  searchValue={query}
                  onSearchChange={setQuery}
                  searchPlaceholder="Search code or requester"
                  statusOptions={STATUS_FILTERS}
                  statusValue={statusFilter}
                  onStatusChange={(v) => setStatusFilter(v as "all" | RxLinkStatus)}
                  activeFilters={activeFilters}
                  onClearAll={() => {
                    setQuery("");
                    setStatusFilter("all");
                  }}
                  resultCount={displayRequests.length}
                  resultNoun={{ singular: "request", plural: "requests" }}
                />
              </MaxWidthLayout>
            </View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}>
              <MaxWidthLayout size="wide">
                <RxLinkRequestTable
                  requests={displayRequests}
                  onRowPress={(id) => router.setParams({ selected: id })}
                  selectedId={selectedRequest?.id ?? null}
                  loading={isLoading && requests.length === 0}
                  emptyMessage="No RxLink requests found"
                />
              </MaxWidthLayout>
            </ScrollView>
          </View>
        </SidePanelLayout>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScreenHeader
        title="RxLink Requests"
        subtitle={`${requests.filter((r) => r.status === "pending").length} awaiting response`}
      />

      {isLoading && sorted.length === 0 ? (
        <ListSkeleton rows={4} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          ListEmptyComponent={<EmptyState icon="pill" message="No RxLink requests yet." />}
          renderItem={({ item }) => (
            <RxLinkRequestCard
              request={item}
              requesterName={item.createdByName}
              onPress={() => router.push({ pathname: "/rxlink/request-details", params: { id: item.id } })}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}
