import React, { useMemo, useRef } from "react";
import { View, Text, Pressable, Animated, Platform} from "react-native";
import { MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/shared/hooks/use-theme";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ThemedView } from "@/shared/components/themed-view";
import ActionButton from "@/shared/components/action-button";
import StatCard from "@/shared/components/stat-card";
import { SectionListContainer } from "@/shared/components/section-list-container";
import { HorizontalScrollContainer } from "@/shared/components/hs-section-container";
import { MediscopeRow } from "@/features/mediscope/components/mediscope-row";
import { MediscopeHsCard } from "@/features/mediscope/components/mediscope-hs-card";
import {
  convertToCardData,
  useMediscopeStore,
} from "@/features/mediscope/hooks/use-mediscope-data";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import PermissionGate from "@/shared/components/permission-gate";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { FeatureColors } from "@/shared/constants/feature-colors";
import { HubPage, HubLayout, HubCard, HubStats, HubActions, HubSearch } from "@/shared/components/web-hub";

export default function MediscopeScreen() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  // Full-screen web only: phones, native and compact web keep the layout below.
  const webHub = Platform.OS === "web" && breakpoint !== "compact";
  const hasPermission = usePermissionsStore((state) => state.hasPermission);
  // A selector that returns the boolean (not the hasPermission function) so the header action
  // appears when permissions load after the first render; React Compiler would otherwise cache it.
  const canUsePrimaryAction = usePermissionsStore((state) => state.hasPermission("mediscope.create"));
  const requests = useMediscopeStore((state) => state.requests);

  const scrollY = useRef(new Animated.Value(0)).current;
  const headerSearchOpacity = scrollY.interpolate({
    inputRange: [60, 120],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const cards = useMemo(
    () =>
      [...requests]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .map(convertToCardData),
    [requests],
  );

  // "Overview" is the current user's own requests — createdBy ===
  // user.id, the same comparison convertToCardData already uses for
  // isOwner — not "any request my facility posted". "Recent Requests"/
  // "Browse" below stay global on purpose, same as rxrfq's "Nearby
  // Requests" and donations' "Recent Donations".
  const myRequests = useMemo(() => {
    const userId = useProfileStore.getState().user.id;
    return requests.filter((r) => r.createdBy === userId);
  }, [requests]);

  // Active = published only, matching RxRFQ's own definition — draft,
  // fulfilled, closed, cancelled, and expired are all non-open states,
  // not currently accepting new responses.
  const myActiveRequests = myRequests.filter((r) => r.status === "published");
  const totalResponses = myActiveRequests.reduce((sum, r) => sum + r.responseCount, 0);
  const fulfilledCount = myRequests.filter((r) => r.status === "fulfilled").length;

  // "My MediScope Requests" below: the current user's own most-recently-
  // created requests, excluding ones that are settled (closed/cancelled)
  // or not yet published (draft) — a draft hasn't actually been posted,
  // so it doesn't belong in a list of what's currently active.
  // myRequests is already the raw (unresolved) data; cards is the
  // already-resolved card view MediscopeRow expects — filtering the
  // latter by an id set from the former gets both the right scope and
  // correctly-populated cards.
  const myRecentRequests = useMemo(() => {
    const myIds = new Set(
      myRequests
        .filter((r) => r.status !== "closed" && r.status !== "cancelled" && r.status !== "draft")
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3)
        .map((r) => r.id),
    );
    return cards.filter((c) => myIds.has(c.id));
  }, [myRequests, cards]);

  const openDetails = (id: string, isOwner: boolean) => {
    router.push({
      pathname: isOwner
        ? "/mediscope/mediscope-details"
        : "/mediscope/mediscope-market-details",
      params: { id },
    });
  };

  if (webHub) {
    const browse = cards.filter((item) => item.status === "published" && !item.isRemoved).slice(0, 9);

    return (
      <HubPage
        title="MediScope"
        subtitle="Find where a product is available"
        primaryAction={
          canUsePrimaryAction
            ? { label: "New request", icon: "plus", onPress: () => router.push("/mediscope/add-mediscope-request") }
            : undefined
        }
        permission="mediscope.view"
        featureName="MediScope"
      >
        <HubSearch placeholder="Search for a product..." onPress={() => router.push("/mediscope/search-mediscope")} />
        <HubLayout
          main={
            <>
              <HubCard
                title="My MediScope Requests"
                onActionPress={() => router.push("/mediscope/my-mediscope")}
                isEmpty={myRecentRequests.length === 0}
                emptyMessage="No MediScope requests yet — submit one to get responses from facilities."
              >
                {myRecentRequests.map((item, index, all) => (
                  <MediscopeRow
                    key={item.id}
                    item={item}
                    isLastItem={index === all.length - 1}
                    onPress={() => openDetails(item.id, item.isOwner)}
                  />
                ))}
              </HubCard>

              <HubCard
                title="Browse"
                onActionPress={() => router.push("/mediscope/list-mediscope")}
                isEmpty={browse.length === 0}
                emptyMessage="No published requests right now."
                padded
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                  {browse.map((item) => (
                    <MediscopeHsCard key={item.id} item={item} onPress={() => openDetails(item.id, item.isOwner)} />
                  ))}
                </View>
              </HubCard>
            </>
          }
          rail={
            <>
              <HubStats
                items={[
                  { label: "Active requests", value: myActiveRequests.length, tone: "success", onPress: () => router.push("/mediscope/my-mediscope") },
                  { label: "Responses", value: totalResponses, tone: "info", onPress: () => router.push("/mediscope/my-mediscope") },
                  { label: "Fulfilled", value: fulfilledCount, tone: "success", onPress: () => router.push("/mediscope/my-mediscope") },
                ]}
              />
              <HubActions
                accent={FeatureColors.MediScope}
                items={[
                  { label: "Browse", description: "Products people are looking for", icon: "magnify", onPress: () => router.push("/mediscope/list-mediscope") },
                  { label: "New request", description: "Find where a product is available", icon: "plus-box-outline", onPress: () => router.push("/mediscope/add-mediscope-request") },
                  { label: "My responses", description: "Requests you have answered", icon: "file-send-outline", onPress: () => router.push("/mediscope/my-responses") },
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
        {/* Sticky Custom Header */}
        <View
          className="border-b px-4 pb-3 pt-3"
          style={{ borderBottomColor: colors.border, borderBottomWidth: 0.5 }}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-1 flex-row items-center">
              {Platform.OS !== "web" && (
              <Pressable onPress={() => router.back()} className="mr-3 p-1">
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </Pressable>
              )}
              <View>
                <Text
                  className="text-2xl font-bold"
                  style={{ color: colors.text }}
                >
                  MediScope
                </Text>
                <Text
                  className="mt-0.5 text-xs"
                  style={{ color: colors.textSecondary }}
                >
                  Find where a product is available
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-2">
              <Animated.View style={{ opacity: headerSearchOpacity }}>
                <Pressable
                  onPress={() => router.push("/mediscope/search-mediscope")}
                  className="h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: colors.backgroundSecondary }}
                >
                  <Ionicons name="search-outline" size={20} color={colors.text} />
                </Pressable>
              </Animated.View>

              {/* Create — web only; native keeps the floating action
                  button below instead. */}
              {Platform.OS === "web" && hasPermission("mediscope.create") && (
                <Pressable
                  onPress={() => router.push("/mediscope/add-mediscope-request")}
                  className="h-10 w-10 items-center justify-center rounded-xl cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: colors.primary }}
                >
                  <Ionicons name="add" size={22} color="#ffffff" />
                </Pressable>
              )}
            </View>
          </View>
        </View>

        <PermissionGate permission="mediscope.view" featureName="MediScope">
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true },
          )}
          scrollEventThrottle={16}
        >
          {/* Search */}
          <View className="mt-6 px-5">
            <Pressable
              onPress={() => router.push("/mediscope/search-mediscope")}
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
                className="ml-3 flex-1 text-base"
                style={{ color: colors.textSecondary }}
              >
                Search for a product...
              </Text>
            </Pressable>
          </View>

          {/* Stats */}
          <View className="mt-6 px-5">
            <Text
              className="mb-3 text-lg font-semibold"
              style={{ color: colors.text }}
            >
              Overview
            </Text>
            <View className="flex-row gap-3">
              <StatCard
                number={`${myActiveRequests.length}`}
                label="Active Requests"
                type="success"
                colors={colors}
                onPress={() => router.push("/mediscope/my-mediscope")}
              />
              <StatCard
                number={`${totalResponses}`}
                label="Responses"
                type="info"
                colors={colors}
                onPress={() => router.push("/mediscope/my-mediscope")}
              />
              <StatCard
                number={`${fulfilledCount}`}
                label="Fulfilled"
                type="warning"
                colors={colors}
                onPress={() => router.push("/mediscope/my-mediscope")}
              />
            </View>
          </View>

          {/* My requests preview */}
          <SectionListContainer
            title="My MediScope Requests"
            backgroundColor={colors.backgroundSecondary}
            textColor={colors.text}
            onViewAllPress={() => router.push("/mediscope/my-mediscope")}
            emptyMessage="No MediScope requests yet — submit one to get responses from facilities"
          >
            {myRecentRequests.map((item, index, slicedArray) => (
              <MediscopeRow
                key={item.id}
                item={item}
                isLastItem={index === slicedArray.length - 1}
                onPress={() => openDetails(item.id, item.isOwner)}
              />
            ))}
          </SectionListContainer>

          {/* Horizontal browse */}
          <HorizontalScrollContainer
            title="Browse"
            textColor={colors.text}
            onViewAllPress={() => router.push("/mediscope/list-mediscope")}
          >
            {cards
              .filter((item) => item.status === "published" && !item.isRemoved)
              .slice(0, 10)
              .map((item) => (
                <MediscopeHsCard
                  key={item.id}
                  item={item}
                  onPress={() => openDetails(item.id, item.isOwner)}
                />
              ))}
          </HorizontalScrollContainer>

          {/* Quick Actions */}
          <View className="mt-6 px-5">
            <Text
              className="mb-3 text-lg font-semibold"
              style={{ color: colors.text }}
            >
              Quick Actions
            </Text>
            <View className="flex-row gap-3">
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="magnify"
                    size={22}
                    color="#2563eb"
                  />
                }
                label="Browse"
                colors={colors}
                onPress={() => router.push("/mediscope/list-mediscope")}
              />
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="plus-box-outline"
                    size={22}
                    color="#16a34a"
                  />
                }
                label="New Request"
                colors={colors}
                onPress={() => router.push("/mediscope/add-mediscope-request")}
              />
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="file-send-outline"
                    size={22}
                    color="#9333ea"
                  />
                }
                label="My Response"
                colors={colors}
                onPress={() => router.push("/mediscope/my-responses")}
              />
            </View>
          </View>
        </Animated.ScrollView>
        </PermissionGate>

        {/* Floating Action Button — native only; web uses the header
            Create button instead. */}
        {Platform.OS !== "web" && hasPermission("mediscope.create") && (
        <Pressable
          onPress={() => router.push("/mediscope/add-mediscope-request")}
          className="absolute bottom-8 right-6 h-16 w-16 items-center justify-center rounded-full shadow-lg active:opacity-90 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: colors.primary,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 8,
          }}
        >
          <Ionicons name="add" size={30} color="#ffffff" />
        </Pressable>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}