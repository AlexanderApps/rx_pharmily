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
import { DonationRow } from "@/features/donations/components/donation-row";
import { DonationHsCard } from "@/features/donations/components/donation-hs-card";
import {
  convertToCardData,
  useDonationStore,
} from "@/features/donations/hooks/use-donation-data";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import PermissionGate from "@/shared/components/permission-gate";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { FeatureColors } from "@/shared/constants/feature-colors";
import { HubPage, HubLayout, HubCard, HubStats, HubActions, HubSearch } from "@/shared/components/web-hub";

export default function DonationsScreen() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  // Full-screen web only: phones, native and compact web keep the layout below.
  const webHub = Platform.OS === "web" && breakpoint !== "compact";
  const hasPermission = usePermissionsStore((state) => state.hasPermission);
  // A selector that returns the boolean (not the hasPermission function) so the header action
  // appears when permissions load after the first render; React Compiler would otherwise cache it.
  const canUsePrimaryAction = usePermissionsStore((state) => state.hasPermission("donations.create"));
  const donations = useDonationStore((state) => state.donations);

  // Animated value to track vertical scroll depth
  // Fades in the header search icon after scrolling past the static search box (~90px)
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerSearchOpacity = scrollY.interpolate({
    inputRange: [60, 120],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const donationCards = useMemo(
    () =>
      [...donations]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .map(convertToCardData),
    [donations]
  );

  // "Overview" and "My Active Donations" are the current user's own
  // donations — createdBy === user.id, the same comparison
  // convertToCardData already uses for isOwner — not "any donation my
  // facility posted", which would also count a colleague's donations.
  const myDonations = useMemo(() => {
    const userId = useProfileStore.getState().user.id;
    return donations.filter((d) => d.createdBy === userId);
  }, [donations]);

  // Active = opened only — "hidden" means not visible to others (an
  // owner-paused state, not currently accepting responses either), and
  // "closed" means no longer accepting items. Matches the same "active"
  // definition already used for RxRFQ (published) and MediScope
  // (published).
  const myActiveDonations = useMemo(
    () => myDonations.filter((d) => d.status === "opened"),
    [myDonations]
  );
  const totalResponses = useMemo(
    () => myActiveDonations.reduce((sum, d) => sum + d.responseCount, 0),
    [myActiveDonations]
  );
  const closedCount = useMemo(
    () => myDonations.filter((d) => d.status === "closed").length,
    [myDonations]
  );

  // "My Active Donations" below: the current user's own most-recently-
  // created donations, excluding ones that are settled (closed) or not
  // publicly visible (hidden) — a hidden donation hasn't actually been
  // put in front of anyone, so it doesn't belong in a list of what's
  // currently active. donationCards is already sorted most-recent-first
  // globally, so filtering it down preserves that order.
  const myRecentDonations = useMemo(() => {
    const myIds = new Set(myDonations.map((d) => d.id));
    return donationCards
      .filter((d) => myIds.has(d.id) && d.status !== "closed" && d.status !== "hidden")
      .slice(0, 3);
  }, [donationCards, myDonations]);

  const openDonationDetails = (id: string, isOwner: boolean) => {
    router.push({
      pathname: isOwner
        ? "/donations/donation-details"
        : "/donations/donation-market-details",
      params: { id },
    });
  };

  if (webHub) {
    const recent = donationCards.filter((item) => item.status === "opened" && !item.isRemoved).slice(0, 9);

    return (
      <HubPage
        title="Donations"
        subtitle="Get and donate medications"
        primaryAction={
          canUsePrimaryAction
            ? { label: "New donation", icon: "plus", onPress: () => router.push("/donations/add-donation") }
            : undefined
        }
        permission="donations.view"
        featureName="Donations"
      >
        <HubSearch placeholder="Search donations..." onPress={() => router.push("/donations/search-donations")} />
        <HubLayout
          main={
            <>
              <HubCard
                title="My Active Donations"
                onActionPress={() => router.push("/donations/my-donations")}
                isEmpty={myRecentDonations.length === 0}
                emptyMessage="No active donations yet — list an item to give away surplus stock."
              >
                {myRecentDonations.map((item, index, all) => (
                  <DonationRow
                    key={item.id}
                    item={item}
                    isLastItem={index === all.length - 1}
                    onPress={() => openDonationDetails(item.id, item.isOwner)}
                  />
                ))}
              </HubCard>

              <HubCard
                title="Recent Donations"
                onActionPress={() => router.push("/donations/list-donations")}
                isEmpty={recent.length === 0}
                emptyMessage="No donations are open right now."
                padded
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                  {recent.map((item) => (
                    <DonationHsCard key={item.id} item={item} onPress={() => openDonationDetails(item.id, item.isOwner)} />
                  ))}
                </View>
              </HubCard>
            </>
          }
          rail={
            <>
              <HubStats
                items={[
                  { label: "Active donations", value: myActiveDonations.length, tone: "success", onPress: () => router.push("/donations/my-donations") },
                  { label: "Responses", value: totalResponses, tone: "info", onPress: () => router.push("/donations/my-donations") },
                  { label: "Closed", value: closedCount, tone: "neutral", onPress: () => router.push("/donations/my-donations") },
                ]}
              />
              <HubActions
                accent={FeatureColors.Donations}
                items={[
                  { label: "Browse", description: "Donations you can claim", icon: "hand-heart-outline", onPress: () => router.push("/donations/list-donations") },
                  { label: "New donation", description: "Give away surplus stock", icon: "plus-box-outline", onPress: () => router.push("/donations/add-donation") },
                  { label: "My responses", description: "Donations you have claimed", icon: "file-send-outline", onPress: () => router.push("/donations/my-responses") },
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
          className="px-4 pt-3 pb-3 border-b-[0.5px]"
          style={{ borderBottomColor: colors.border }}
        >
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center flex-1">
              {/* Backward Stack Navigation */}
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
                  Donations
                </Text>
                <Text
                  className="text-xs mt-0.5"
                  style={{ color: colors.textSecondary }}
                >
                  Get and donate medications
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-2">
              {/* Dynamic Header Search Button (visible only when scrolled down) */}
              <Animated.View style={{ opacity: headerSearchOpacity }}>
                <Pressable
                  onPress={() => router.push("/donations/search-donations")}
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

              {/* Create — web only; native keeps the floating action
                  button below instead. */}
              {Platform.OS === "web" && hasPermission("donations.create") && (
                <Pressable
                  onPress={() => router.push("/donations/add-donation")}
                  className="w-10 h-10 rounded-xl justify-center items-center cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: colors.primary }}
                >
                  <Ionicons name="add" size={22} color="#ffffff" />
                </Pressable>
              )}
            </View>
          </View>
        </View>

        {/* Scrollable Main Area mapped to Animated Tracking */}
        <PermissionGate permission="donations.view" featureName="Donations">
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
          scrollEventThrottle={16}
        >
          {/* Main Search Button (Static Layout Placement) */}
          <View className="px-5 mt-6">
            <Pressable
              onPress={() => router.push("/donations/search-donations")}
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
                Search donations...
              </Text>
            </Pressable>
          </View>

          {/* Stats Overview */}
          <View className="px-5 mt-6">
            <Text
              className="text-lg font-semibold mb-3"
              style={{ color: colors.text }}
            >
              Overview
            </Text>
            <View className="flex-row gap-3">
              <StatCard
                number={`${myActiveDonations.length}`}
                label="Active Donations"
                type="success"
                colors={colors}
                onPress={() => router.push("/donations/my-donations")}
              />
              <StatCard
                number={`${totalResponses}`}
                label="Responses"
                type="info"
                colors={colors}
                onPress={() => router.push("/donations/my-donations")}
              />
              <StatCard
                number={`${closedCount}`}
                label="Closed"
                type="warning"
                colors={colors}
                onPress={() => router.push("/donations/my-donations")}
              />
            </View>
          </View>

          {/* My Active Donations */}
          <SectionListContainer
            title="My Active Donations"
            backgroundColor={colors.backgroundSecondary}
            textColor={colors.text}
            onViewAllPress={() => router.push("/donations/my-donations")}
            emptyMessage="No active donations yet — list an item to give away surplus stock"
          >
            {myRecentDonations.map((item, index, slicedArray) => (
              <DonationRow
                key={item.id}
                item={item}
                isLastItem={index === slicedArray.length - 1}
                onPress={() => openDonationDetails(item.id, item.isOwner)}
              />
            ))}
          </SectionListContainer>

          {/* Recent Donations */}
          <HorizontalScrollContainer
            title="Recent Donations"
            textColor={colors.text}
            onViewAllPress={() => router.push("/donations/list-donations")}
          >
            {donationCards
              .filter((item) => item.status === "opened" && !item.isRemoved)
              .slice(0, 10)
              .map((item) => (
                <DonationHsCard
                  key={item.id}
                  item={item}
                  onPress={() => openDonationDetails(item.id, item.isOwner)}
                />
              ))}
          </HorizontalScrollContainer>

          {/* Quick Actions */}
          <View className="px-5 mt-6">
            <Text
              className="text-lg font-semibold mb-3"
              style={{ color: colors.text }}
            >
              Quick Actions
            </Text>
            <View className="flex-row gap-3">
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="hand-heart-outline"
                    size={22}
                    color="#2563eb"
                  />
                }
                label="Browse"
                colors={colors}
                onPress={() => router.push("/donations/list-donations")}
              />
              <ActionButton
                icon={
                  <MaterialCommunityIcons
                    name="plus-box-outline"
                    size={22}
                    color="#16a34a"
                  />
                }
                label="New Donation"
                colors={colors}
                onPress={() => router.push("/donations/add-donation")}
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
                onPress={() => router.push("/donations/my-responses")}
              />
            </View>
          </View>
        </Animated.ScrollView>
        </PermissionGate>

        {/* Floating Action Button — native only; web uses the header
            Create button instead. */}
        {Platform.OS !== "web" && hasPermission("donations.create") && (
        <Pressable
          onPress={() => router.push("/donations/add-donation")}
          className="absolute right-6 bottom-8 w-16 h-16 rounded-full justify-center items-center shadow-lg active:opacity-90 cursor-pointer hover:opacity-90"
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