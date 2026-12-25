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
import { useAppSettingsStore } from "@/features/app-settings/hooks/use-app-settings";
import { isMediscopePastDeadline } from "@/shared/utils/deadline";
import { ThemedView } from "@/shared/components/themed-view";
import SearchButton from "@/shared/components/search-button";
import SearchFilterChip from "@/shared/components/search-filter-chip";
import MoreMenu from "@/shared/components/more-menu";
import MediscopeListContainer from "@/features/mediscope/components/mediscope-list-container";
import {
  convertToCardData,
  useMediscopeStore,
} from "@/features/mediscope/hooks/use-mediscope-data";

// Matches RxRFQ's own "Closing Soon" quick filter, same threshold.
const CLOSING_SOON_DAYS = 7;

function ListMediscopeContent() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const hasPermission = usePermissionsStore((state) => state.hasPermission);
  // A selector that returns the boolean (not the hasPermission function) so the header action
  // appears when permissions load after the first render; React Compiler would otherwise cache it.
  const canUsePrimaryAction = usePermissionsStore((state) => state.hasPermission("mediscope.create"));
  // Full-screen web only: title + search + filters header. Phones keep the original header.
  const webList = Platform.OS === "web" && breakpoint !== "compact";
  const requests = useMediscopeStore((state) => state.requests);
  const mediscopeDefaultDeadlineDays = useAppSettingsStore((state) => state.mediscopeDefaultDeadlineDays);
  const { mine } = useLocalSearchParams<{ mine?: string }>();
  const [closingSoonOnly, setClosingSoonOnly] = useState(false);

  // "View All" from the index page's "My MediScope Requests" section
  // links here with ?mine=true, scoping the list to requests this user
  // created — otherwise this is the public marketplace view, which (like
  // every other browse screen) only shows what's actually open to
  // respond to; draft, cancelled, closed, and expired requests aren't
  // available regardless of who created them.
  const cards = useMemo(() => {
    const now = Date.now();
    const soonCutoff = now + CLOSING_SOON_DAYS * 24 * 60 * 60 * 1000;
    return [...requests]
      .filter((r) => {
        const matchesBaseline =
          mine === "true"
            ? r.canManage
            : r.status === "published" &&
              !r.isRemoved &&
              !isMediscopePastDeadline(r.submissionDeadline, r.createdAt, mediscopeDefaultDeadlineDays);
        if (!matchesBaseline) return false;
        if (closingSoonOnly) {
          // No deadline at all means nothing to be "soon" about.
          if (!r.submissionDeadline) return false;
          const deadline = new Date(r.submissionDeadline).getTime();
          if (deadline < now || deadline > soonCutoff) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(convertToCardData);
  }, [requests, mine, closingSoonOnly, mediscopeDefaultDeadlineDays]);

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {webList ? (
          <WebListHeader
            title="Browse MediScope"
            subtitle="Products people are looking for"
            searchPlaceholder="Search for a product..."
            onSearchPress={() => router.push("/mediscope/search-mediscope")}
            primaryAction={
              canUsePrimaryAction
                ? { label: "New request", icon: "plus", onPress: () => router.push("/mediscope/add-mediscope-request") }
                : undefined
            }
            filters={
              <SearchFilterChip
                label="Closing Soon"
                icon="clock-alert-outline"
                active={closingSoonOnly}
                activeColor={colors.error}
                onPress={() => setClosingSoonOnly((v) => !v)}
                />
            }
          />
        ) : (
          <>
        <ThemedView
          style={{
            paddingHorizontal: 20,
            paddingBottom: 16,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <ThemedView
            style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16 }}
          >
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

            <ThemedView style={{ flex: 1 }}>
              <SearchButton
                placeholder="Search MediScope..."
                onPress={() => router.push("/mediscope/search-mediscope")}
                variant="default"
              />
            </ThemedView>

            <MoreMenu
              iconColor={colors.text}
              style={{ backgroundColor: colors.backgroundElement }}
              items={[
                {
                  label: "New Request",
                  icon: "add-outline",
                  onPress: () => router.push("/mediscope/add-mediscope-request"),
                },
              ]}
            />
          </ThemedView>
        </ThemedView>

        {/* Quick Filters */}
        <ThemedView style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <SearchFilterChip
            label="Closing Soon"
            icon="clock-alert-outline"
            active={closingSoonOnly}
            activeColor={colors.error}
            onPress={() => setClosingSoonOnly((v) => !v)}
          />
        </ThemedView>

          </>
        )}

        <ThemedView style={{ flex: 1 }}>
          <MediscopeListContainer
            requests={cards}
            isCreatorView={mine === "true"}
            onCardPress={(id) => {
              const isOwner = cards.find((c) => c.id === id)?.isOwner;
              router.push({
                pathname: isOwner
                  ? "/mediscope/mediscope-details"
                  : "/mediscope/mediscope-market-details",
                params: { id },
              });
            }}
          />
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

// The hub is gated, but this page can also be opened directly by its address.
export default function ListMediscope() {
  return (
    <PermissionGate permission="mediscope.view" featureName="MediScope">
      <ListMediscopeContent />
    </PermissionGate>
  );
}
