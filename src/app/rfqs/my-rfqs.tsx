import React from "react";
import { ScrollView, Pressable, View, Platform} from "react-native";

import { ThemedText } from "@/shared/components/themed-text";
import { ThemedView } from "@/shared/components/themed-view";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "@/shared/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import RxRfqListContainer from "@/features/rxrfqs/components/rxrfq-list-container";
import RxRfqListTable from "@/features/rxrfqs/components/rxrfq-list-table";
import { useRxRfqViewPreference, type RxRfqView } from "@/features/rxrfqs/hooks/use-rxrfq-view-preference";
import PageHeader from "@/shared/components/page-header";
import MaxWidthLayout from "@/shared/components/max-width-layout";
import FilterBar from "@/shared/components/filter-bar";
import ViewToggle from "@/shared/components/view-toggle";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import SidePanelLayout from "@/shared/components/side-panel";
import PanelButton from "@/shared/components/panel-button";
import Badge from "@/shared/components/badge";
import RxRfqDetailPanel from "@/features/rxrfqs/components/rxrfq-detail-panel";
import { STATUS_META } from "@/features/rxrfqs/components/rxrfq-status-meta";
import { useRxRfqsStore } from "@/features/rxrfqs/hooks/use-rxrfq-data";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";

const RFQ_FILTERS = ["All", "Published", "Draft", "Closed", "Awarded", "Cancelled", "Responded"] as const;
type FilterType = (typeof RFQ_FILTERS)[number];

export default function MyRxRfqScreen() {
  const { filter, selected } = useLocalSearchParams<{ filter?: string; selected?: string }>();
  const { colors } = useTheme();
  const rxrfqMarketPlace = useRxRfqsStore((state) => state.rxrfqMarketPlace);
  const rxrfqs = useRxRfqsStore((state) => state.rxrfqs);
  const isLoading = useRxRfqsStore((state) => state.isLoading);

  // 1. Deriving state directly from query params fixes navigation bugs
  const activeFilter = React.useMemo<FilterType>(() => {
    if (!filter) return "All";

    const formattedFilter =
      filter.charAt(0).toUpperCase() + filter.slice(1).toLowerCase();

    return RFQ_FILTERS.includes(formattedFilter as FilterType)
      ? (formattedFilter as FilterType)
      : "All";
  }, [filter]);

  // This screen is "My RxRFQs" — it's meant to show only the current
  // user's own requests (createdBy === user.id), the same comparison
  // every isOwner field in the app already uses. rxrfqMarketPlace is the
  // raw data still carrying createdBy; rxrfqs is the already-resolved
  // card view (facilityName/facilityLocation joined in) that
  // RxRfqListContainer expects — filtering the latter by an id set from
  // the former gets both the right scope and correctly-populated cards.
  const myRfqs = React.useMemo(() => {
    const userId = useProfileStore.getState().user.id;
    const myIds = new Set(
      rxrfqMarketPlace.filter((rfq) => rfq.createdBy === userId).map((rfq) => rfq.id),
    );
    return rxrfqs.filter((rfq) => myIds.has(rfq.id));
  }, [rxrfqMarketPlace, rxrfqs]);

  // "Responded" isn't a real status value — it's active requests
  // (published) that have at least one response, so it needs its own
  // compound check rather than the direct status match every other
  // filter uses.
  const filteredRfqs = React.useMemo(() => {
    return myRfqs.filter((rfq) => {
      if (activeFilter === "All") return true;
      if (activeFilter === "Responded") return rfq.status === "published" && rfq.responseCount > 0;
      return rfq.status?.toLowerCase() === activeFilter.toLowerCase();
    });
  }, [myRfqs, activeFilter]);

  // 3. Update the route parameters instead of changing local state
  const handleFilterPress = (filterItem: string) => {
    router.setParams({ filter: filterItem.toLowerCase() });
  };

  // Row activation (table) and card press (cards) share this one handler.
  const openRfq = (id: string) =>
    router.push({
      pathname: "/rfqs/rxrfq-details-screen",
      params: { id },
    });

  // --- Web table layout (regular and above only) -------------------------
  // Native and compact web keep the original screen below, untouched. The
  // search text only exists in the web layout, so elsewhere the list is
  // exactly filteredRfqs.
  const breakpoint = useBreakpoint();
  const useWebTableLayout = Platform.OS === "web" && breakpoint !== "compact";
  const [view, setView] = useRxRfqViewPreference();
  const [query, setQuery] = React.useState("");

  const displayRfqs = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!useWebTableLayout || !q) return filteredRfqs;
    return filteredRfqs.filter(
      (rfq) =>
        rfq.code.toLowerCase().includes(q) ||
        rfq.facilityName.toLowerCase().includes(q) ||
        rfq.facilityLocation.toLowerCase().includes(q),
    );
  }, [filteredRfqs, query, useWebTableLayout]);

  // The row shown in the side panel lives in the URL (?selected=<id>), so it
  // survives reload and back/forward. It is looked up in all of the user's
  // RxRFQs, not the filtered list, so changing a filter never closes it.
  const selectedRfq = React.useMemo(
    () => (selected ? (myRfqs.find((r) => r.id === selected) ?? null) : null),
    [selected, myRfqs],
  );
  const selectRfq = (id: string) => router.setParams({ selected: id });
  const closePanel = React.useCallback(() => router.setParams({ selected: undefined }), []);

  if (useWebTableLayout) {
    const activeFilters = [
      ...(activeFilter !== "All"
        ? [{ key: "status", label: `Status: ${activeFilter}`, onRemove: () => handleFilterPress("All") }]
        : []),
      ...(query.trim()
        ? [{ key: "search", label: `Search: ${query.trim()}`, onRemove: () => setQuery("") }]
        : []),
    ];

    return (
      <ThemedView className="flex-1">
        <SafeAreaView style={{ flex: 1 }}>
          <PageHeader
            title="My RxRFQs"
            subtitle="Manage and track your requests for quotations"
            breadcrumbs={[{ label: "RxRFQs", href: "/rfqs" }, { label: "My RxRFQs" }]}
            contentSize="wide"
          />

          <SidePanelLayout
            open={!!selectedRfq}
            onClose={closePanel}
            title={selectedRfq?.code ?? ""}
            subtitle={selectedRfq ? `${selectedRfq.facilityName}${selectedRfq.facilityLocation ? ` · ${selectedRfq.facilityLocation}` : ""}` : undefined}
            headerAccessory={
              selectedRfq && STATUS_META[selectedRfq.status] ? (
                <Badge
                  label={STATUS_META[selectedRfq.status].label}
                  icon={STATUS_META[selectedRfq.status].icon}
                  tone={STATUS_META[selectedRfq.status].tone}
                  size="sm"
                />
              ) : undefined
            }
            panel={selectedRfq ? <RxRfqDetailPanel rfq={selectedRfq} /> : null}
            footer={
              selectedRfq ? (
                <PanelButton label="Open full details" icon="open-in-new" onPress={() => openRfq(selectedRfq.id)} />
              ) : undefined
            }
          >
            <View style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12 }}>
              <MaxWidthLayout size="wide">
                <FilterBar
                  searchValue={query}
                  onSearchChange={setQuery}
                  searchPlaceholder="Search code or facility"
                  statusOptions={RFQ_FILTERS.map((f) => ({ value: f, label: f }))}
                  statusValue={activeFilter}
                  onStatusChange={handleFilterPress}
                  activeFilters={activeFilters}
                  onClearAll={() => {
                    setQuery("");
                    handleFilterPress("All");
                  }}
                  resultCount={displayRfqs.length}
                  resultNoun={{ singular: "RxRFQ", plural: "RxRFQs" }}
                  trailing={
                    <ViewToggle<RxRfqView>
                      accessibilityLabel="Display as"
                      value={view}
                      onChange={setView}
                      options={[
                        { value: "table", label: "Table", icon: "table" },
                        { value: "cards", label: "Cards", icon: "view-grid-outline" },
                      ]}
                    />
                  }
                />
              </MaxWidthLayout>
            </View>

            {view === "table" ? (
              // One vertical scroller for the whole table (rows are rendered
              // directly, not virtualised); the table's sticky header sticks
              // to this ScrollView.
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
              >
                <MaxWidthLayout size="wide">
                  <RxRfqListTable
                    rfqs={displayRfqs}
                    isCreatorView
                    onRowPress={selectRfq}
                    selectedId={selectedRfq?.id ?? null}
                    loading={isLoading}
                    emptyMessage="No RxRFQs found"
                  />
                </MaxWidthLayout>
              </ScrollView>
            ) : (
              <ThemedView style={{ flex: 1 }}>
                <RxRfqListContainer rfqs={displayRfqs} isCreatorView onCardPress={openRfq} />
              </ThemedView>
            )}
            </View>
          </SidePanelLayout>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView className="flex-1">
      <SafeAreaView style={{ flex: 1 }}>
        <View
          className="px-4 pt-3 pb-3 border-b-[0.5px]"
          style={{ borderBottomColor: colors.backgroundElement }}
        >
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center flex-1">
              {Platform.OS !== "web" && (
              <Pressable
                onPress={() => router.back()}
                className="mr-3 p-1"
              >
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </Pressable>
              )}

              <View>
                <ThemedText
                  className="text-2xl font-bold"
                  style={{ color: colors.text }}
                >
                  My RxRFQs
                </ThemedText>
                <ThemedText
                  className="text-xs mt-0.5"
                  style={{ color: colors.textSecondary }}
                >
                  Manage and track your requests for quotations
                </ThemedText>
              </View>
            </View>
          </View>
        </View>

        <ThemedView className="py-[15px]">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, maxHeight: 56 }}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}
          >
            {RFQ_FILTERS.map((filterItem) => {
              const isActive = activeFilter === filterItem;

              return (
                <Pressable
                  key={filterItem}
                  onPress={() => handleFilterPress(filterItem)}
                  className="px-[18px] py-2 rounded-full border-[1.5px] items-center justify-center"
                  style={
                    isActive
                      ? { backgroundColor: colors.secondary, borderColor: colors.secondary }
                      : { backgroundColor: "transparent", borderColor: "rgba(128,128,128,0.2)" }
                  }
                >
                  <ThemedText
                    className="text-sm font-semibold"
                    style={isActive ? { color: "#FFFFFF" } : undefined}
                  >
                    {filterItem}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>
        </ThemedView>

        <ThemedView style={{ flex: 1 }}>
          <RxRfqListContainer
            rfqs={filteredRfqs}
            isCreatorView
            onCardPress={openRfq}
          />
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}


