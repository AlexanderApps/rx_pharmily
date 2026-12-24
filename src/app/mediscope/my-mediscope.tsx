import React from "react";
import { ScrollView, Pressable, View, Platform} from "react-native";

import { ThemedText } from "@/shared/components/themed-text";
import { ThemedView } from "@/shared/components/themed-view";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "@/shared/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import MediscopeListContainer from "@/features/mediscope/components/mediscope-list-container";
import { convertToCardData, useMediscopeStore } from "@/features/mediscope/hooks/use-mediscope-data";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import MediscopeListTable from "@/features/mediscope/components/mediscope-list-table";
import { useListViewPreference, type ListView } from "@/shared/hooks/use-list-view-preference";
import PageHeader from "@/shared/components/page-header";
import MaxWidthLayout from "@/shared/components/max-width-layout";
import FilterBar from "@/shared/components/filter-bar";
import ViewToggle from "@/shared/components/view-toggle";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import SidePanelLayout from "@/shared/components/side-panel";
import PanelButton from "@/shared/components/panel-button";
import Badge from "@/shared/components/badge";
import MediscopeDetailPanel from "@/features/mediscope/components/mediscope-detail-panel";
import { STATUS_META } from "@/features/mediscope/components/mediscope-status-meta";

const MEDISCOPE_FILTERS = ["All", "Published", "Draft", "Fulfilled", "Closed", "Cancelled", "Responded"] as const;
type FilterType = (typeof MEDISCOPE_FILTERS)[number];

// Mirrors app/rfqs/my-rfqs.tsx's structure exactly — same filter-tab
// pattern, same query-param-driven active filter, same createdBy scope.
export default function MyMediscopeScreen() {
  const { filter, selected } = useLocalSearchParams<{ filter?: string; selected?: string }>();
  const { colors } = useTheme();
  const requests = useMediscopeStore((state) => state.requests);

  const activeFilter = React.useMemo<FilterType>(() => {
    if (!filter) return "All";

    const formattedFilter =
      filter.charAt(0).toUpperCase() + filter.slice(1).toLowerCase();

    return MEDISCOPE_FILTERS.includes(formattedFilter as FilterType)
      ? (formattedFilter as FilterType)
      : "All";
  }, [filter]);

  // This screen is "My MediScope" — it's meant to show only the current
  // user's own requests (createdBy === user.id), the same comparison
  // every isOwner field in the app already uses.
  const myRequests = React.useMemo(() => {
    const userId = useProfileStore.getState().user.id;
    return requests.filter((r) => r.createdBy === userId);
  }, [requests]);

  // "Responded" isn't a real status value — it's active requests
  // (published) that have at least one response, so it needs its own
  // compound check rather than the direct status match every other
  // filter uses. Matches RxRFQ's own "Responded" filter exactly.
  const filteredRequests = React.useMemo(() => {
    const filtered = myRequests.filter((r) => {
      if (activeFilter === "All") return true;
      if (activeFilter === "Responded") return r.status === "published" && r.responseCount > 0;
      return r.status?.toLowerCase() === activeFilter.toLowerCase();
    });
    return filtered
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(convertToCardData);
  }, [myRequests, activeFilter]);

  const handleFilterPress = (filterItem: string) => {
    router.setParams({ filter: filterItem.toLowerCase() });
  };

  // Row activation (table) and card press (cards) share this one handler.
  const openRequest = (id: string) =>
    router.push({
      pathname: "/mediscope/mediscope-details",
      params: { id },
    });

  // --- Web table layout (regular and above only) -------------------------
  // Native and compact web keep the original screen below, untouched. The
  // search text only exists in the web layout, so elsewhere the list is
  // exactly filteredRequests.
  const breakpoint = useBreakpoint();
  const useWebTableLayout = Platform.OS === "web" && breakpoint !== "compact";
  const [view, setView] = useListViewPreference("rxpharmily:mediscope-view");
  const [query, setQuery] = React.useState("");
  const isLoading = useMediscopeStore((state) => state.isLoading);

  const displayRequests = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!useWebTableLayout || !q) return filteredRequests;
    return filteredRequests.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.product.toLowerCase().includes(q) ||
        r.facilityName.toLowerCase().includes(q) ||
        r.facilityLocation.toLowerCase().includes(q),
    );
  }, [filteredRequests, query, useWebTableLayout]);

  // The row shown in the side panel lives in the URL (?selected=<id>), so it
  // survives reload and back/forward. It is looked up in all of the user's
  // requests, not the filtered list, so changing a filter never closes it.
  const selectedRequest = React.useMemo(() => {
    if (!selected) return null;
    const match = myRequests.find((r) => r.id === selected);
    return match ? convertToCardData(match) : null;
  }, [selected, myRequests]);
  const selectRequest = (id: string) => router.setParams({ selected: id });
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
            title="My MediScope"
            subtitle="Manage and track your MediScope requests"
            breadcrumbs={[{ label: "MediScope", href: "/mediscope" }, { label: "My MediScope" }]}
            contentSize="wide"
          />

          <SidePanelLayout
            open={!!selectedRequest}
            onClose={closePanel}
            title={selectedRequest?.code ?? ""}
            subtitle={selectedRequest?.product}
            headerAccessory={
              selectedRequest && STATUS_META[selectedRequest.status] ? (
                <Badge
                  label={STATUS_META[selectedRequest.status].label}
                  icon={STATUS_META[selectedRequest.status].icon}
                  tone={STATUS_META[selectedRequest.status].tone}
                  size="sm"
                />
              ) : undefined
            }
            panel={selectedRequest ? <MediscopeDetailPanel request={selectedRequest} /> : null}
            footer={
              selectedRequest ? (
                <PanelButton
                  label="Open full details"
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
                  searchPlaceholder="Search code, product or facility"
                  statusOptions={MEDISCOPE_FILTERS.map((f) => ({ value: f, label: f }))}
                  statusValue={activeFilter}
                  onStatusChange={handleFilterPress}
                  activeFilters={activeFilters}
                  onClearAll={() => {
                    setQuery("");
                    handleFilterPress("All");
                  }}
                  resultCount={displayRequests.length}
                  resultNoun={{ singular: "request", plural: "requests" }}
                  trailing={
                    <ViewToggle<ListView>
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
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
              >
                <MaxWidthLayout size="wide">
                  <MediscopeListTable
                    requests={displayRequests}
                    isCreatorView
                    onRowPress={selectRequest}
                    selectedId={selectedRequest?.id ?? null}
                    loading={isLoading}
                    emptyMessage="No MediScope requests found"
                  />
                </MaxWidthLayout>
              </ScrollView>
            ) : (
              <ThemedView style={{ flex: 1 }}>
                <MediscopeListContainer requests={displayRequests} isCreatorView onCardPress={openRequest} />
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
                  My MediScope
                </ThemedText>
                <ThemedText
                  className="text-xs mt-0.5"
                  style={{ color: colors.textSecondary }}
                >
                  Manage and track your MediScope requests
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
            {MEDISCOPE_FILTERS.map((filterItem) => {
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
          <MediscopeListContainer
            requests={filteredRequests}
            isCreatorView
            onCardPress={(id) =>
              router.push({
                pathname: "/mediscope/mediscope-details",
                params: { id },
              })
            }
          />
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}
