import HeaderIconButton from "@/shared/components/header-icon-button";
import PermissionGate from "@/shared/components/permission-gate";
import React, { useMemo, useRef } from "react";
import { View, Text, Pressable, ScrollView, Share, Platform} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { format } from "timeago.js";
import { useTheme } from "@/shared/hooks/use-theme";
import { toast } from "@/shared/hooks/use-toast";
import DetailSkeleton from "@/shared/components/detail-skeleton";
import { ThemedView } from "@/shared/components/themed-view";
import PageHeader from "@/shared/components/page-header";
import MaxWidthLayout from "@/shared/components/max-width-layout";
import { HubCard, HubLayout, HubStats } from "@/shared/components/web-hub";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import ClickableAvatar from "@/features/profile/components/clickable-avatar";
import { useDonationStore } from "@/features/donations/hooks/use-donation-data";
import ModerationControl from "@/features/content-moderation/components/moderation-control";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { DonationResponseFormData, isDonationItemAvailable, getExpiryTier } from "@/features/donations/types/donation.types";
import DonationClaimSheet, {
  DonationClaimSheetHandle,
} from "@/features/donations/components/donation-claim-sheet";
import PrintButton from "@/shared/components/print-button";
import NotFoundScreen from "@/shared/components/not-found-screen";
import ShareToChatSheet, { ShareToChatSheetRef } from "@/features/chat/components/share-to-chat-sheet";
import { useBookmarksStore } from "@/features/bookmarks/hooks/use-bookmarks-data";
import { buildDonationItemListHtml } from "@/features/donations/utils/donation-pdf";

// Public view — anyone browsing the market lands here. Owners are routed to
// /donations/donation-details for management instead.
function DonationMarketDetailsScreenContent() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const webDetail = Platform.OS === "web" && breakpoint !== "compact";
  const { id } = useLocalSearchParams<{ id: string }>();
  const donations = useDonationStore((state) => state.donations);
  const isLoadingDonations = useDonationStore((state) => state.isLoading);
  const addResponse = useDonationStore((state) => state.addResponse);
  const claimSheetRef = useRef<DonationClaimSheetHandle>(null);
  const shareToChatRef = useRef<ShareToChatSheetRef>(null);

  const donation = useMemo(
    () => donations.find((d) => d.id === id),
    [donations, id]
  );
  const isBookmarked = useBookmarksStore((state) => state.isBookmarked("donation", donation?.id ?? ""));
  const toggleBookmark = useBookmarksStore((state) => state.toggleBookmark);
  const canClaimPermission = usePermissionsStore((state) => state.hasPermission("donations.claim"));

  if (!donation) {
    if (isLoadingDonations) {
      return (
        <SafeAreaView
          className="flex-1"
          style={{ backgroundColor: colors.background }}
        >
          <DetailSkeleton rows={4} />
        </SafeAreaView>
      );
    }
    return (
      <NotFoundScreen
        icon="hand-heart-outline"
        title="Donation not found"
        message="This donation may have been removed, or the link you followed is no longer valid."
      />
    );
  }

  const activeItems = donation.donatedItems.filter(isDonationItemAvailable);
  const canClaim = donation.status === "opened" && !donation.isRemoved && activeItems.length > 0 && canClaimPermission;

  const handleSubmitClaim = async (data: DonationResponseFormData) => {
    const ok = await addResponse(data);
    if (ok) {
      toast.success("Claim submitted.");
    } else {
      toast.error("Couldn't submit your claim. Please try again.");
    }
    return ok;
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Donation ${donation.code} from ${donation.facilityName}: ${donation.donatedItems
          .map((i) => i.product)
          .join(", ")}`,
      });
    } catch {}
  };

  const heroBlock = (
    <>
        {/* Hero */}
        <View className="flex-row items-center gap-3 mb-3">
          <ClickableAvatar
            entityType="facility"
            entityId={donation.facility}
            name={donation.facilityName}
            avatarColor={colors.secondary}
            subtitle="Posted this donation"
            size={52}
          />
          <View className="flex-1 gap-1">
            <Text
              className="text-lg font-semibold"
              style={{ color: colors.text }}
            >
              {donation.facilityName}
            </Text>
            <View className="flex-row items-center gap-1">
              <MaterialCommunityIcons
                name="map-marker-outline"
                size={14}
                color={colors.textSecondary}
              />
              <Text
                className="text-[13px]"
                style={{ color: colors.textSecondary }}
              >
                {donation.facilityLocation}
              </Text>
            </View>
          </View>
        </View>
    </>
  );

  const categoriesBlock = (
    <>
        {/* Categories */}
        {donation.categories.length > 0 && (
          <View className="flex-row flex-wrap gap-1.5 mb-3">
            {donation.categories.map((c) => (
              <View
                key={c}
                className="px-2.5 py-1.5 rounded-full"
                style={{ backgroundColor: colors.backgroundElement }}
              >
                <Text
                  className="text-[11px] font-semibold"
                  style={{ color: colors.textSecondary }}
                >
                  {c}
                </Text>
              </View>
            ))}
          </View>
        )}
    </>
  );

  const commentBlock = (
    <>
        {/* Comment */}
        {donation.comment ? (
          <Text
            className="text-sm leading-5 mb-4"
            style={{ color: colors.textSecondary }}
          >
            {donation.comment}
          </Text>
        ) : null}
    </>
  );

  const termsBlock = (
    <>
        {/* Terms */}
        {donation.termsOfService ? (
          <View
            className="rounded-[14px] border p-3.5 gap-1 mb-4"
            style={{
              backgroundColor: colors.backgroundSecondary,
              borderColor: colors.border,
            }}
          >
            <Text
              className="text-[13px] font-bold"
              style={{ color: colors.text }}
            >
              Terms
            </Text>
            <Text
              className="text-[13px] leading-[19px]"
              style={{ color: colors.textSecondary }}
            >
              {donation.termsOfService}
            </Text>
          </View>
        ) : null}
    </>
  );

  const itemsBlock = (
    <>
        {/* Available Items */}
        <Text
          className="text-xs font-medium uppercase tracking-wide mb-2"
          style={{ color: colors.text }}
        >
          Available Items ({activeItems.length})
        </Text>

        <View
          className="rounded-2xl border-[0.5px] overflow-hidden"
          style={{
            backgroundColor: colors.backgroundSecondary,
            borderColor: colors.border,
          }}
        >
          {activeItems.map((item, index) => {
            const expiryTier = getExpiryTier(item.expiryDate);
            const expiryColor = colors[expiryTier.colorKey];

            return (
              <View
                key={item.id}
                className="p-3.5"
                style={
                  index !== activeItems.length - 1
                    ? { borderBottomWidth: 0.5, borderBottomColor: colors.border }
                    : undefined
                }
              >
                <View className="flex-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text
                      className="text-sm font-semibold flex-1"
                      style={{ color: colors.text }}
                      numberOfLines={1}
                    >
                      {item.product}
                    </Text>
                    <View
                      className="px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: expiryColor + "18" }}
                    >
                      <Text className="text-[10px] font-bold" style={{ color: expiryColor }}>
                        {expiryTier.label}
                      </Text>
                    </View>
                  </View>
                  <Text
                    className="text-xs mt-[3px]"
                    style={{ color: colors.textSecondary }}
                  >
                    {item.quantity}{item.uom ? ` ${item.uom}` : ""} available · expires{" "}
                    {new Date(item.expiryDate).toLocaleDateString(undefined, {
                      day: "2-digit",
                      month: "short",
                    })}
                  </Text>
                </View>
              </View>
            );
          })}

          {activeItems.length === 0 && (
            <Text
              className="text-[13px] p-3.5"
              style={{ color: colors.textSecondary }}
            >
              No items currently available.
            </Text>
          )}
        </View>
    </>
  );

  const headerActions = (
    <>
        <PrintButton
          variant="icon"
          fileName={`Donation-${donation.code}-Items`}
          getHtml={() => buildDonationItemListHtml(donation)}
        />

        <HeaderIconButton
          iconSet="ion"
          icon="share-outline"
          label="Share"
          color={colors.textSecondary}
          className="w-9 h-9 justify-center items-center"
          hitSlop={8}
          onPress={handleShare}
        />

        <HeaderIconButton
          icon="chat-plus-outline"
          label="Share to chat"
          color={colors.textSecondary}
          className="w-9 h-9 justify-center items-center"
          hitSlop={8}
          onPress={() => shareToChatRef.current?.present()}
        />

        <HeaderIconButton
          icon={isBookmarked ? "bookmark" : "bookmark-outline"}
          label={isBookmarked ? "Remove bookmark" : "Bookmark"}
          color={isBookmarked ? colors.primary : colors.textSecondary}
          className="w-9 h-9 justify-center items-center"
          hitSlop={8}
          onPress={() =>
            donation &&
            toggleBookmark("donation", donation.id, {
              code: donation.code,
              title: donation.facilityName,
              subtitle: donation.facilityLocation,
              status: donation.status,
            })
          }
        />
    </>
  );

  const claimButton = (
    <>
          <Pressable
            onPress={() => claimSheetRef.current?.open()}
            className="h-12 rounded-[14px] flex-row items-center justify-center gap-2 active:opacity-90"
            style={{ backgroundColor: colors.primary }}
          >
            <MaterialCommunityIcons
              name="hand-heart-outline"
              size={18}
              color={webDetail ? colors.onPrimary : "#fff"}
            />
            <Text className="text-[15px] font-semibold" style={{ color: webDetail ? colors.onPrimary : "#fff" }}>
              Claim Items
            </Text>
          </Pressable>
    </>
  );

  if (webDetail) {
    return (
      <ThemedView type="canvas" className="flex-1">
        <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
          <PageHeader
            title={donation.code}
            subtitle={`${donation.facilityName} · Posted ${format(donation.createdAt)}`}
            breadcrumbs={[]}
            actions={<View style={{ flexDirection: "row", gap: 8 }}>{headerActions}</View>}
            contentSize="standard"
          />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingBottom: 48 }}>
            <MaxWidthLayout size="standard">
              <ModerationControl contentType="donation" isRemoved={donation.isRemoved} removedReason={donation.removedReason} />
              <HubLayout
                main={
                  <>
                    <HubCard title="About this donation" padded>
                      <View style={{ marginBottom: -12 }}>
                        {heroBlock}
                        {categoriesBlock}
                        {commentBlock}
                      </View>
                    </HubCard>
                    <View>{itemsBlock}</View>
                  </>
                }
                rail={
                  <>
                    {canClaim ? claimButton : null}
                    <HubStats
                      title="Details"
                      items={[
                        { label: "Status", value: donation.status === "opened" ? "Open" : donation.status, tone: donation.status === "opened" ? "success" : "neutral" },
                        { label: "Items available", value: activeItems.length, tone: "info" },
                        { label: "Posted", value: format(donation.createdAt) },
                      ]}
                    />
                    {termsBlock}
                  </>
                }
              />
            </MaxWidthLayout>
          </ScrollView>
          <DonationClaimSheet ref={claimSheetRef} donationId={donation.id} items={donation.donatedItems} onSubmit={handleSubmitClaim} />
          <ShareToChatSheet
            ref={shareToChatRef}
            entity={{ type: "donation", id: donation.id, code: donation.code, title: donation.facilityName, subtitle: donation.facilityLocation, status: donation.status }}
          />
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: colors.background }}
    >
      {/* Navbar */}
      <View
        className="flex-row items-center px-4 py-3 border-b-[0.5px] gap-3"
        style={{ borderBottomColor: colors.border }}
      >
        {Platform.OS !== "web" && (
        <Pressable
          onPress={() => router.back()}
          className="w-9 h-9 justify-center items-center"
          hitSlop={8}
        >
          <Ionicons name="arrow-back-outline" size={22} color={colors.text} />
        </Pressable>
        )}

        <View className="flex-1">
          <Text
            className="text-[15px] font-medium"
            style={{ color: colors.text }}
          >
            {donation.code}
          </Text>
          <Text
            className="text-xs mt-px"
            style={{ color: colors.textSecondary }}
          >
            {format(donation.createdAt)}
          </Text>
        </View>

        {headerActions}
      </View>

      <ScrollView contentContainerClassName="px-4 pt-4">
        <ModerationControl
          contentType="donation"
          isRemoved={donation.isRemoved}
          removedReason={donation.removedReason}
        />

        {heroBlock}

        {categoriesBlock}

        {commentBlock}

        {termsBlock}

        {itemsBlock}

        <View className={canClaim ? "h-[100px]" : "h-6"} />
      </ScrollView>

      {/* Claim FAB */}
      {canClaim && (
        <View className="absolute bottom-6 left-4 right-4">
          {claimButton}
        </View>
      )}

      <DonationClaimSheet
        ref={claimSheetRef}
        donationId={donation.id}
        items={donation.donatedItems}
        onSubmit={handleSubmitClaim}
      />

      <ShareToChatSheet
        ref={shareToChatRef}
        entity={{
          type: "donation",
          id: donation.id,
          code: donation.code,
          title: donation.facilityName,
          subtitle: donation.facilityLocation,
          status: donation.status,
        }}
      />
    </SafeAreaView>
  );
}

// The hub is gated, but this page can also be opened directly by its address.
export default function DonationMarketDetailsScreen() {
  return (
    <PermissionGate permission="donations.view" featureName="Donations">
      <DonationMarketDetailsScreenContent />
    </PermissionGate>
  );
}
