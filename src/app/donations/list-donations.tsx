import PermissionGate from "@/shared/components/permission-gate";
import { useMemo, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, Platform} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { WebListHeader } from "@/shared/components/web-hub";

import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@/shared/hooks/use-theme";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { ThemedView } from "@/shared/components/themed-view";
import SearchButton from "@/shared/components/search-button";
import SearchFilterChip from "@/shared/components/search-filter-chip";
import DonationList from "@/features/donations/components/donation-list";
import MoreMenu from "@/shared/components/more-menu";
import {
  convertToCardData,
  useDonationStore,
} from "@/features/donations/hooks/use-donation-data";

// Matches "Expiring Soon" on the full Search screen's own filter set —
// same threshold, kept as the one quick filter inline here.
const EXPIRING_SOON_DAYS = 30;

function DonationsContent() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const hasPermission = usePermissionsStore((state) => state.hasPermission);
  // A selector that returns the boolean (not the hasPermission function) so the header action
  // appears when permissions load after the first render; React Compiler would otherwise cache it.
  const canUsePrimaryAction = usePermissionsStore((state) => state.hasPermission("donations.create"));
  // Full-screen web only: title + search + filters header. Phones keep the original header.
  const webList = Platform.OS === "web" && breakpoint !== "compact";
  const currentUserId = useAuthStore((state) => state.user?.id);
  const donations = useDonationStore((state) => state.donations);
  const deleteDonation = useDonationStore((state) => state.deleteDonation);
  const { mine } = useLocalSearchParams<{ mine?: string }>();
  const [expiringSoonOnly, setExpiringSoonOnly] = useState(false);

  // "View All" from the index page's "My Active Donations" section links
  // here with ?mine=true, scoping the list to donations this user created
  // — otherwise this is the public marketplace view, which (like every
  // other browse screen) only shows what's actually open to claim; hidden
  // and closed donations aren't available regardless of who created them.
  const donationCards = useMemo(() => {
    const now = Date.now();
    const soonCutoff = now + EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000;
    return [...donations]
      .filter((d) => {
        const matchesBaseline = mine === "true" ? d.createdBy === currentUserId : d.status === "opened" && !d.isRemoved;
        if (!matchesBaseline) return false;
        if (expiringSoonOnly) {
          const hasExpiringSoonItem = d.donatedItems.some((item) => {
            const expiry = new Date(item.expiryDate).getTime();
            return expiry >= now && expiry <= soonCutoff;
          });
          if (!hasExpiringSoonItem) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(convertToCardData);
  }, [donations, mine, currentUserId, expiringSoonOnly]);

  const handleDelete = async (id: string) => {
    const donation = donations.find((d) => d.id === id);
    const ok = await confirm({
      title: "Delete donation?",
      message: `${donation?.code ?? "This donation"} will be removed for everyone. You can't undo this.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const success = await deleteDonation(id);
    toast[success ? "success" : "error"](success ? "Donation deleted." : "Couldn't delete the donation.");
  };

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {webList ? (
          <WebListHeader
            title="Browse donations"
            subtitle="Medications available to claim"
            searchPlaceholder="Search donations..."
            onSearchPress={() => router.push("/donations/search-donations")}
            primaryAction={
              canUsePrimaryAction
                ? { label: "New donation", icon: "plus", onPress: () => router.push("/donations/add-donation") }
                : undefined
            }
            filters={
              <SearchFilterChip
                label="Expiring Soon"
                icon="clock-alert-outline"
                active={expiringSoonOnly}
                activeColor={colors.error}
                onPress={() => setExpiringSoonOnly((v) => !v)}
                />
            }
          />
        ) : (
          <>
        {/* Header */}
        <ThemedView
          style={{
            paddingHorizontal: 20,
            paddingBottom: 16,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <ThemedView
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              marginTop: 16,
            }}
          >
            {/* Back Button */}
            {Platform.OS !== "web" && (
            <Pressable
              onPress={() => router.back()}
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: colors.backgroundElement,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>
            )}

            {/* Search */}
            <ThemedView style={{ flex: 1 }}>
              <SearchButton
                placeholder="Search donations..."
                onPress={() => {
                  router.push("/donations/search-donations");
                }}
                variant="default"
              />
            </ThemedView>

            {/* More Menu */}
            <MoreMenu
              iconColor={colors.text}
              style={{ backgroundColor: colors.backgroundElement }}
              items={[
                {
                  label: "New Donation",
                  icon: "add-outline",
                  onPress: () => router.push("/donations/add-donation"),
                },
              ]}
            />
          </ThemedView>
        </ThemedView>

        {/* Quick Filters */}
        <ThemedView style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <SearchFilterChip
            label="Expiring Soon"
            icon="clock-alert-outline"
            active={expiringSoonOnly}
            activeColor={colors.error}
            onPress={() => setExpiringSoonOnly((v) => !v)}
          />
        </ThemedView>

          </>
        )}

        {/* Screen Content Feed */}
        <ThemedView style={{ flex: 1, paddingHorizontal: 0 }}>
          <DonationList
            donations={donationCards}
            onCardPress={(id) => {
              const donation = donations.find((d) => d.id === id);
              const isOwner = donation?.createdBy === currentUserId;
              router.push({
                pathname: isOwner
                  ? "/donations/donation-details"
                  : "/donations/donation-market-details",
                params: { id },
              });
            }}
            onCardEdit={(id) =>
              router.push({
                pathname: "/donations/add-donation",
                params: { id },
              })
            }
            onCardDelete={handleDelete}
          />
        </ThemedView>

        {/* Floating Add Donation Button (the desktop header has its own New donation action) */}
        {!webList && (
        <Pressable
          onPress={() => router.push("/donations/add-donation")}
          style={{
            position: "absolute",
            bottom: 32,
            right: 24,
            width: 64,
            height: 64,
            borderRadius: 20,

            backgroundColor: colors.primary,

            justifyContent: "center",
            alignItems: "center",

            shadowColor: "#000",
            shadowOffset: {
              width: 0,
              height: 6,
            },
            shadowOpacity: 0.2,
            shadowRadius: 10,
            opacity: 0.96,

            elevation: 8,
          }}
        >
          <Ionicons name="add" size={32} color="#ffffff" />
        </Pressable>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

// The hub is gated, but this page can also be opened directly by its address.
export default function Donations() {
  return (
    <PermissionGate permission="donations.view" featureName="Donations">
      <DonationsContent />
    </PermissionGate>
  );
}
