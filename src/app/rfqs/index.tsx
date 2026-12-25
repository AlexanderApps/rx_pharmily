import React, { useMemo, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Animated, Platform} from "react-native";
import { MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/shared/hooks/use-theme";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ThemedView } from "@/shared/components/themed-view";
import ActionButton from "@/shared/components/action-button";
import StatCard from "@/shared/components/stat-card";
import { SectionListContainer } from "@/shared/components/section-list-container";
import { HorizontalScrollContainer } from "@/shared/components/hs-section-container";
import { HorizontalRequestCard } from "@/features/rxrfqs/components/hs-card-container";
import { RxRfqCardData } from "@/features/rxrfqs/types/rxrfqs.types";
import { useRxRfqsStore } from "@/features/rxrfqs/hooks/use-rxrfq-data";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import { RequestCardRow } from "@/features/rxrfqs/components/request-card-row";
import PageHeader from "@/shared/components/page-header";
import MaxWidthLayout from "@/shared/components/max-width-layout";
import PermissionGate from "@/shared/components/permission-gate";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { FeatureColors } from "@/shared/constants/feature-colors";
import { HubPage, HubLayout, HubCard, HubStats, HubActions, HubSearch } from "@/shared/components/web-hub";

export default function RxRfqScreen() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  // Full-screen web only: phones, native and compact web keep the layout below.
  const webHub = Platform.OS === "web" && breakpoint !== "compact";
  const hasPermission = usePermissionsStore((state) => state.hasPermission);
  // A selector that returns the boolean (not the hasPermission function) so the header action
  // appears when permissions load after the first render; React Compiler would otherwise cache it.
  const canUsePrimaryAction = usePermissionsStore((state) => state.hasPermission("rxrfq.create"));
  const nearByRequests = useRxRfqsStore((state) => state.rxrfqs);
  const rxrfqMarketPlace = useRxRfqsStore((state) => state.rxrfqMarketPlace);

  // Animated value to track vertical scroll depth
  // Fades in the header search icon after scrolling past the static search box (~90px)
  const scrollY = useRef(new Animated.Value(0)).current;

  const headerSearchOpacity = scrollY.interpolate({
    inputRange: [60, 120],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  // "Overview" is the current user's own RFQs — createdBy === user.id,
  // the same comparison every isOwner field in this app already uses —
  // not "any RFQ my facility posted", which would also count a
  // colleague's requests.
  //
  // Active = published only. draft/closed/awarded/cancelled/expired are
  // all non-open states (not accepting new responses), so none of them
  // count toward "active" here.
  const overviewStats = useMemo(() => {
    const userId = useProfileStore.getState().user.id;
    const myOwnRequests = rxrfqMarketPlace.filter((rfq) => rfq.createdBy === userId);
    const myActiveRequests = myOwnRequests.filter((rfq) => rfq.status === "published");
    const totalResponses = myActiveRequests.reduce(
      (sum, rfq) => sum + rfq.responseCount,
      0,
    );
    // "Awaiting" is active requests with zero responses yet — the ones
    // that still need something to happen before there's a decision to
    // make, not the ones that already have responses to review.
    const awaitingDecision = myActiveRequests.filter(
      (rfq) => rfq.responseCount === 0,
    ).length;

    return {
      activeCount: myActiveRequests.length,
      totalResponses,
      awaitingDecision,
      draftCount: myOwnRequests.filter((rfq) => rfq.status === "draft").length,
      closedCount: myOwnRequests.filter((rfq) => rfq.status === "closed").length,
      awardedCount: myOwnRequests.filter((rfq) => rfq.status === "awarded").length,
    };
  }, [rxrfqMarketPlace]);

  // "My Active RxRFQs" below: the current user's own most-recently-created
  // requests, excluding ones that are settled (closed/cancelled) or not
  // yet published (draft) — a draft hasn't actually been posted, so it
  // doesn't belong in a list of what's currently active. Sorted by
  // createdAt from the raw rxrfqMarketPlace data (a draft RFQ may have
  // no meaningful publishedAt yet), then displayed via rxrfqs, the
  // already-resolved card view RequestCardRow expects.
  const myRecentRfqs = useMemo(() => {
    const userId = useProfileStore.getState().user.id;
    const myOwnRfqs = rxrfqMarketPlace
      .filter(
        (rfq) =>
          rfq.createdBy === userId &&
          rfq.status !== "closed" &&
          rfq.status !== "cancelled" &&
          rfq.status !== "draft",
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 3);

    const cardsById = new Map(nearByRequests.map((card) => [card.id, card]));
    return myOwnRfqs
      .map((rfq) => cardsById.get(rfq.id))
      .filter((card): card is RxRfqCardData => !!card);
  }, [rxrfqMarketPlace, nearByRequests]);

  const nearByRequestsAction = (id: string) => {
    router.push({
      pathname: "/rfqs/rxrfq-market-details",
      params: { id },
    });
  };

  const myRequestsAction = (id: string) => {
    router.push({
      pathname: "/rfqs/rxrfq-details-screen",
      params: { id },
    });
  };

  if (webHub) {
    const nearby = nearByRequests
      .filter((data) => data.facilityLocation === "Accra" && data.status === "published" && !data.isRemoved)
      .slice(0, 10);
    const toMine = (filter: string) => () => router.push({ pathname: "/rfqs/my-rfqs", params: { filter } });

    return (
      <HubPage
        title="RxRFQs"
        subtitle="Get quotes for your medications"
        primaryAction={
          canUsePrimaryAction
            ? { label: "New RxRFQ", icon: "plus", onPress: () => router.push("/rfqs/add-rfqs") }
            : undefined
        }
        permission="rxrfq.view"
        featureName="RxRFQ"
      >
        <HubSearch placeholder="Search medication..." onPress={() => router.push("/rfqs/search-rfqs")} />
        <HubLayout
          main={
            <>
              <HubCard
                title="My Active RxRFQs"
                onActionPress={() => router.push("/rfqs/my-rfqs")}
                isEmpty={myRecentRfqs.length === 0}
                emptyMessage="No active RxRFQs yet — post one to get quotes from facilities."
              >
                {myRecentRfqs.map((item, index, all) => (
                  <RequestCardRow
                    key={item.id}
                    item={item}
                    isLastItem={index === all.length - 1}
                    onPress={() => myRequestsAction(item.id)}
                  />
                ))}
              </HubCard>

              <HubCard
                title="Nearby Requests"
                onActionPress={() => router.push("/rfqs/list-rfqs")}
                isEmpty={nearby.length === 0}
                emptyMessage="No nearby requests right now."
                padded
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                  {nearby.map((item) => (
                    <HorizontalRequestCard key={item.id} item={item} onPress={() => nearByRequestsAction(item.id)} />
                  ))}
                </View>
              </HubCard>
            </>
          }
          rail={
            <>
              <HubStats
                items={[
                  { label: "Active requests", value: overviewStats.activeCount, tone: "success", onPress: toMine("published") },
                  { label: "Responses", value: overviewStats.totalResponses, tone: "info", onPress: toMine("published") },
                  { label: "Awaiting responses", value: overviewStats.awaitingDecision, tone: "warning", onPress: toMine("published") },
                  { label: "Draft", value: overviewStats.draftCount, tone: "neutral", onPress: toMine("draft") },
                  { label: "Closed", value: overviewStats.closedCount, tone: "neutral", onPress: toMine("closed") },
                  { label: "Awarded", value: overviewStats.awardedCount, tone: "success", onPress: toMine("awarded") },
                ]}
              />
              <HubActions
                accent={FeatureColors.RxRFQ}
                items={[
                  { label: "Browse", description: "Open requests from facilities", icon: "storefront-outline", onPress: () => router.push("/rfqs/list-rfqs") },
                  { label: "My responses", description: "Quotes you have sent", icon: "file-send-outline", onPress: () => router.push("/rfqs/my-responses") },
                  { label: "New request", description: "Ask facilities for a quote", icon: "plus-circle-outline", onPress: () => router.push("/rfqs/add-rfqs") },
                ]}
              />
            </>
          }
        />
      </HubPage>
    );
  }

  return (
    <ThemedView className="flex-1">
      <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
        {/* Web: shared page frame. The search trigger stays as it was
            (it fades in once the static search box scrolls away). */}
        {Platform.OS === "web" && (
          <PageHeader
            title="RxRFQs"
            subtitle="Get quotes for your medications"
            breadcrumbs={[{ label: "RxRFQs" }]}
            actions={
              <Animated.View style={{ opacity: headerSearchOpacity }}>
                <Pressable
                  onPress={() => router.push("/rfqs/search-rfqs")}
                  className="w-10 h-10 rounded-xl justify-center items-center"
                  style={{ backgroundColor: colors.backgroundSecondary }}
                  accessibilityRole="button"
                  accessibilityLabel="Search RxRFQs"
                >
                  <Ionicons name="search-outline" size={20} color={colors.text} />
                </Pressable>
              </Animated.View>
            }
            primaryAction={
              hasPermission("rxrfq.create")
                ? {
                    label: "New RxRFQ",
                    icon: "plus",
                    onPress: () => router.push("/rfqs/add-rfqs"),
                  }
                : undefined
            }
          />
        )}

        {/* Sticky Custom Header (native) */}
        {Platform.OS !== "web" && (
        <View className="px-4 pt-3 pb-3 border-b-[0.5px]" style={{ borderBottomColor: colors.border }}>
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center flex-1">
              {/* Backward Stack Navigation */}
              <Pressable
                onPress={() => router.back()}
                className="mr-3 p-1"
              >
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </Pressable>

              <View>
                <Text className="text-2xl font-bold" style={{ color: colors.text }}>
                  RxRFQs
                </Text>
                <Text
                  className="text-xs mt-0.5"
                  style={{ color: colors.textSecondary }}
                >
                  Get quotes for your medications
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-2">
              {/* Dynamic Header Search Button (visible only when scrolled down) */}
              <Animated.View style={{ opacity: headerSearchOpacity }}>
                <Pressable
                  onPress={() => router.push("/rfqs/search-rfqs")}
                  className="w-10 h-10 rounded-xl justify-center items-center"
                  style={{ backgroundColor: colors.backgroundSecondary }}
                >
                  <Ionicons
                    name="search-outline"
                    size={20}
                    color={colors.text}
                  />
                </Pressable>
              </Animated.View>

            </View>
          </View>
        </View>
        )}

        {/* Scrollable Main Area mapped to Animated Tracking */}
        <PermissionGate permission="rxrfq.view" featureName="RxRFQ">
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true },
          )}
          scrollEventThrottle={16}
        >
          {/* No-op on native; caps and centers content on web. */}
          <MaxWidthLayout size="standard">
          {/* Main Search Button (Static Layout Placement) */}
          <View className="px-5 mt-6">
            <Pressable
              onPress={() => router.push("/rfqs/search-rfqs")}
              className="flex-row items-center rounded-2xl border px-4 py-3 active:opacity-70"
              style={{
                backgroundColor: colors.backgroundSecondary,
                borderColor: colors.border,
              }}
            >
              <Ionicons
                name="search-outline"
                size={20}
                color={colors.textSecondary}
              />
              <Text
                className="flex-1 ml-3 text-base"
                style={{ color: colors.textSecondary }}
              >
                Search medication...
              </Text>
            </Pressable>
          </View>

          {/* Stats Overview */}
          <View className="px-5 mt-6">
            <Text className="text-lg font-semibold mb-3" style={{ color: colors.text }}>
              Overview
            </Text>

            <View className="flex-row gap-3">
              <StatCard
                number={overviewStats.activeCount.toString()}
                label="Active Requests"
                type="success"
                colors={colors}
                onPress={() =>
                  router.push({
                    pathname: "/rfqs/my-rfqs",
                    params: { filter: "published" },
                  })
                }
              />
              <StatCard
                number={overviewStats.totalResponses.toString()}
                label="Responses"
                type="info"
                colors={colors}
                onPress={() =>
                  router.push({
                    pathname: "/rfqs/my-rfqs",
                    params: { filter: "published" },
                  })
                }
              />
              <StatCard
                number={overviewStats.awaitingDecision.toString()}
                label="Awaiting"
                type="warning"
                colors={colors}
                onPress={() =>
                  router.push({
                    pathname: "/rfqs/my-rfqs",
                    params: { filter: "published" },
                  })
                }
              />
            </View>

            <View className="flex-row gap-3 mt-3">
              <StatCard
                number={overviewStats.draftCount.toString()}
                label="Draft"
                type="info"
                colors={colors}
                onPress={() =>
                  router.push({
                    pathname: "/rfqs/my-rfqs",
                    params: { filter: "draft" },
                  })
                }
              />
              <StatCard
                number={overviewStats.closedCount.toString()}
                label="Closed"
                type="warning"
                colors={colors}
                onPress={() =>
                  router.push({
                    pathname: "/rfqs/my-rfqs",
                    params: { filter: "closed" },
                  })
                }
              />
              <StatCard
                number={overviewStats.awardedCount.toString()}
                label="Awarded"
                type="success"
                colors={colors}
                onPress={() =>
                  router.push({
                    pathname: "/rfqs/my-rfqs",
                    params: { filter: "awarded" },
                  })
                }
              />
            </View>
          </View>

          {/* My RxRFQs */}
          <SectionListContainer
            title={"My Active RxRFQs"}
            backgroundColor={colors.backgroundSecondary}
            textColor={colors.text}
            onViewAllPress={() => router.push("/rfqs/my-rfqs")}
            emptyMessage="No active RxRFQs yet — post one to get quotes from facilities"
          >
            {myRecentRfqs.map((item, index, slicedArray) => (
              <RequestCardRow
                key={item.id}
                item={item}
                isLastItem={index === slicedArray.length - 1}
                onPress={() => myRequestsAction(item.id)}
              />
            ))}
          </SectionListContainer>

          {/* Nearby Requests */}
          <HorizontalScrollContainer
            title={"Nearby Requests"}
            textColor={colors.text}
            onViewAllPress={() => router.push("/rfqs/list-rfqs")}
          >
            {nearByRequests
              .filter(
                (data) =>
                  data.facilityLocation === "Accra" && data.status === "published" && !data.isRemoved,
              )
              .slice(0, 10)
              .map((item, index) => (
                <HorizontalRequestCard
                  key={index}
                  item={item}
                  onPress={() => nearByRequestsAction(item.id)}
                />
              ))}
          </HorizontalScrollContainer>

          {/* Quick Actions */}
          <View className="px-5 mt-6">
            <Text className="text-lg font-semibold mb-3" style={{ color: colors.text }}>
              Quick Actions
            </Text>
            <View className="flex-row gap-3">
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="storefront-outline"
                    size={22}
                    color="#2563eb"
                  />
                }
                label="Browse"
                colors={colors}
                onPress={() => router.push("/rfqs/list-rfqs")}
              />
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="file-send-outline"
                    size={22}
                    color="#16a34a"
                  />
                }
                label="My Response"
                colors={colors}
                onPress={() => router.push("/rfqs/my-responses")}
              />
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="plus-circle"
                    size={22}
                    color="#9333ea"
                  />
                }
                label="New Request"
                colors={colors}
                onPress={() => router.push("/rfqs/add-rfqs")}
              />
            </View>
          </View>
          </MaxWidthLayout>
        </Animated.ScrollView>
        </PermissionGate>

        {/* Floating Action Button — native only; web uses the header
            Create button instead. */}
        {Platform.OS !== "web" && hasPermission("rxrfq.create") && (
        <Pressable
          onPress={() => router.push("/rfqs/add-rfqs")}
          className="absolute right-6 bottom-8 w-16 h-16 rounded-full justify-center items-center shadow-lg active:opacity-90 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: colors.primary || "#16a34a",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 8,
          }}
        >
          <Ionicons
            name="add"
            size={30}
            color="#ffffff"
          />
        </Pressable>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}
