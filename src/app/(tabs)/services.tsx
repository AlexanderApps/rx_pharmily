import React from "react";
import { View, Text, ScrollView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";

import { ThemedText } from "@/shared/components/themed-text";
import { ThemedView } from "@/shared/components/themed-view";
import ActionButton from "@/shared/components/action-button";
import PageHeader from "@/shared/components/page-header";
import MaxWidthLayout from "@/shared/components/max-width-layout";
import { HubCard, HubLayout, HubActions } from "@/shared/components/web-hub";
import { useTheme } from "@/shared/hooks/use-theme";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { FeatureColors } from "@/shared/constants/feature-colors";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";

interface ServiceItem {
  label: string;
  description: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  /** Feature key checked with hasFeature(). */
  feature: string;
  route: string;
  /** Tile colour on phones (unchanged from before). */
  color: string;
  /** Feature identity colour on desktop web. */
  accent: string;
  /** Desktop column: marketplace features vs. tools and support. */
  group: "market" | "tools";
}

const SERVICES: ServiceItem[] = [
  { label: "RxRFQs", description: "Request and send quotes for medications", icon: "file-document-outline", feature: "RxRFQ", route: "/rfqs", color: "#16a34a", accent: FeatureColors.RxRFQ, group: "market" },
  { label: "MediScope", description: "Find where a product is available", icon: "heart-search", feature: "MediScope", route: "/mediscope", color: "#16a34a", accent: FeatureColors.MediScope, group: "market" },
  { label: "Donations", description: "Give and receive surplus medications", icon: "heart-outline", feature: "Donations", route: "/donations", color: "#9333ea", accent: FeatureColors.Donations, group: "market" },
  { label: "Jobs", description: "Pharmacy roles and applications", icon: "office-building", feature: "Jobs", route: "/jobs", color: "#2563eb", accent: FeatureColors.Jobs, group: "market" },
  { label: "RxChat", description: "Message facilities and colleagues", icon: "chat-outline", feature: "RxChat", route: "/chat", color: "#0891b2", accent: FeatureColors.RxChat, group: "tools" },
  { label: "RxAds", description: "Reach pharmacy professionals", icon: "bullhorn-outline", feature: "Ads", route: "/ads", color: "#dc2626", accent: FeatureColors.Ads, group: "market" },
  { label: "RxLink", description: "Search and connect to source medications", icon: "pill", feature: "RxLink", route: "/rxlink", color: "#0d9488", accent: FeatureColors.RxLink, group: "tools" },
  { label: "RxVitals", description: "Track and log vital signs", icon: "heart-pulse", feature: "RxVital", route: "/vitals", color: "#dc2626", accent: "#DC2626", group: "tools" },
  { label: "RxHelp", description: "FAQ, consults and asking a pharmacist", icon: "lifebuoy", feature: "RxHelp", route: "/help", color: "#0891b2", accent: "#0891B2", group: "tools" },
  { label: "Formulary", description: "Browse and request formulary items", icon: "clipboard-plus-outline", feature: "Formulary", route: "/formulary", color: "#d97706", accent: "#D97706", group: "tools" },
];

const UTILITIES: ServiceItem[] = [
  { label: "Price Checker", description: "Compare medication prices", icon: "cash-check", feature: "price_checker", route: "/utilities/price-checker", color: "#0d9488", accent: "#0D9488", group: "tools" },
];

// Percentage widths only resolve against a full-width parent, so every
// wrapper below is stretched explicitly.
const TILE_WIDTH = "w-[30%]";

export default function ServiceScreen() {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const hasFeature = usePermissionsStore((state) => state.hasFeature);
  const hasFetchedFeatures = usePermissionsStore((state) => state.hasFetchedFeatures);

  const available = (items: ServiceItem[]) => (hasFetchedFeatures ? items.filter((s) => hasFeature(s.feature)) : []);
  const services = available(SERVICES);
  const utilities = available(UTILITIES);

  // Full-screen web only: grouped rows instead of the phone tile grid.
  if (Platform.OS === "web" && breakpoint !== "compact") {
    const toItems = (list: ServiceItem[]) =>
      list.map((s) => ({
        label: s.label,
        description: s.description,
        icon: s.icon,
        accent: s.accent,
        onPress: () => router.push(s.route as any),
      }));
    const market = services.filter((s) => s.group === "market");
    const tools = services.filter((s) => s.group === "tools");
    return (
      <ThemedView type="canvas" className="flex-1">
        <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
          <PageHeader title="Services" subtitle="Explore available services and resources" breadcrumbs={[]} contentSize="standard" />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingBottom: 48 }}>
            <MaxWidthLayout size="standard">
              <View style={{ gap: 20 }}>
                {services.length === 0 ? (
                  <HubCard title="Services" isEmpty emptyMessage="No services are available for your account yet." />
                ) : (
                  <HubLayout
                    main={market.length > 0 ? <HubActions title="Marketplace" accent={colors.primary} items={toItems(market)} /> : null}
                    rail={tools.length > 0 ? <HubActions title="Tools and support" accent={colors.primary} items={toItems(tools)} /> : null}
                  />
                )}
                {utilities.length > 0 && (
                  <HubActions title="Utilities" accent={colors.primary} items={toItems(utilities)} />
                )}
              </View>
            </MaxWidthLayout>
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const renderGrid = (list: ServiceItem[]) => (
    <View className="w-full flex-row flex-wrap gap-3">
      {list.map((s) => (
        <ActionButton
          key={s.label}
          icon={<MaterialCommunityIcons name={s.icon} size={22} color={s.color} />}
          label={s.label}
          tintColor={s.color}
          colors={colors}
          widthClassName={TILE_WIDTH}
          onPress={() => router.push(s.route as any)}
        />
      ))}
    </View>
  );

  return (
    <ThemedView className="flex-1">
      <SafeAreaView className="flex-1">
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
          <ThemedView className="px-5 py-4 border-b" style={{ borderBottomColor: colors.backgroundSecondary }}>
            <ThemedText className="text-2xl font-bold">Services</ThemedText>
            <ThemedText className="mt-1">Explore available services and resources</ThemedText>
          </ThemedView>

          <View className="w-full px-5 mt-5">
            <Text className="text-lg font-semibold mb-3" style={{ color: colors.text }}>
              Quick Actions
            </Text>
            {renderGrid(services)}
          </View>

          {utilities.length > 0 && (
            <View className="w-full px-5 mt-6">
              <Text className="text-lg font-semibold mb-3" style={{ color: colors.text }}>
                Utilities
              </Text>
              {renderGrid(utilities)}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
