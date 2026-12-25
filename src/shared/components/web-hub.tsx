import React from "react";
import { View, Text, Pressable, ScrollView, type TextStyle } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemedView } from "@/shared/components/themed-view";
import PageHeader, { type PageHeaderPrimaryAction } from "@/shared/components/page-header";
import MaxWidthLayout from "@/shared/components/max-width-layout";
import PermissionGate from "@/shared/components/permission-gate";
import { useHeaderInTopBar } from "@/shared/components/top-bar-header";
import { useTheme } from "@/shared/hooks/use-theme";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { Radii } from "@/shared/constants/radii";
import { Typography } from "@/shared/constants/typography";
import { focusRingStyle } from "@/shared/constants/state-layer";

// Desktop-web building blocks for a feature's landing ("hub") screen —
// RxRFQs, Jobs, Donations, MediScope, Ads. Used ONLY from each screen's
// web branch (Platform.OS === "web" && breakpoint !== "compact"); the phone
// layout of those screens never renders any of this.
//
// Direction (docs/DESIGN_DIRECTION.md, same vocabulary as the Frappe-style
// workspace in rx_ui): neutral surfaces with a hairline border, one accent
// colour per feature used only for icon tiles, status shown by a small dot
// rather than a tinted block, and a main-column + right-rail layout from
// the wide breakpoint up.

const RAIL_WIDTH = 320;
const GAP = 20;

// ---------------------------------------------------------------------------
// Page scaffold
// ---------------------------------------------------------------------------

interface HubPageProps {
  title: string;
  subtitle: string;
  primaryAction?: PageHeaderPrimaryAction;
  /** Permission that gates the whole screen, and the name shown when it is missing. */
  permission: string;
  featureName: string;
  children: React.ReactNode;
}

/** Page frame shared by every feature hub: header, gate, scroll, centred column. */
export const HubPage: React.FC<HubPageProps> = ({ title, subtitle, primaryAction, permission, featureName, children }) => (
  <ThemedView type="canvas" className="flex-1">
    <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
      {/* an empty breadcrumbs list selects the page-frame header (no back link) even without a primary action */}
      <PageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbs={[]}
        primaryAction={primaryAction}
        contentSize="standard"
      />
      <PermissionGate permission={permission} featureName={featureName}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingBottom: 48 }}>
          <MaxWidthLayout size="standard">
            <View style={{ gap: GAP }}>{children}</View>
          </MaxWidthLayout>
        </ScrollView>
      </PermissionGate>
    </SafeAreaView>
  </ThemedView>
);

interface WebListHeaderProps {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  onSearchPress: () => void;
  primaryAction?: PageHeaderPrimaryAction;
  /** Quick-filter chips shown under the search field. */
  filters?: React.ReactNode;
}

/** Title, search and quick filters for browse/list screens (desktop web only). */
export const WebListHeader: React.FC<WebListHeaderProps> = ({
  title,
  subtitle,
  searchPlaceholder,
  onSearchPress,
  primaryAction,
  filters,
}) => {
  const inTopBar = useHeaderInTopBar();
  return (
  <>
    <PageHeader title={title} subtitle={subtitle} breadcrumbs={[]} primaryAction={primaryAction} contentSize="wide" />
    <View style={{ paddingHorizontal: 24, paddingTop: inTopBar ? 20 : 12, paddingBottom: 4, gap: 12 }}>
      <HubSearch placeholder={searchPlaceholder} onPress={onSearchPress} />
      {filters ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{filters}</View> : null}
    </View>
  </>
  );
};

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

interface HubLayoutProps {
  main: React.ReactNode;
  rail: React.ReactNode;
  /** Below the wide breakpoint, which column comes first. Default: the rail. */
  stackMainFirst?: boolean;
}

/**
 * Wide: main column on the left, a 320px rail on the right.
 * Regular: one column, the rail (overview + quick actions, both short)
 * first so the glanceable part stays at the top.
 */
export const HubLayout: React.FC<HubLayoutProps> = ({ main, rail, stackMainFirst = false }) => {
  const breakpoint = useBreakpoint();
  if (breakpoint === "wide") {
    return (
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: GAP }}>
        <View style={{ flex: 1, minWidth: 0, gap: GAP }}>{main}</View>
        <View style={{ width: RAIL_WIDTH, gap: GAP }}>{rail}</View>
      </View>
    );
  }
  return (
    <View style={{ gap: GAP }}>
      <View style={{ gap: GAP }}>{stackMainFirst ? main : rail}</View>
      <View style={{ gap: GAP }}>{stackMainFirst ? rail : main}</View>
    </View>
  );
};

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

interface HubCardProps {
  title: string;
  /** Link on the right of the header ("View all"). */
  actionLabel?: string;
  onActionPress?: () => void;
  /** Shown instead of children when the card has nothing to list. */
  emptyMessage?: string;
  isEmpty?: boolean;
  /** Pad the body (for grids / free content). Lists of rows manage their own padding. */
  padded?: boolean;
  children?: React.ReactNode;
}

export const HubCard: React.FC<HubCardProps> = ({
  title,
  actionLabel = "View all",
  onActionPress,
  emptyMessage,
  isEmpty = false,
  padded = false,
  children,
}) => {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: Radii.md,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.divider,
        }}
      >
        <Text style={[Typography["title-sm"], { color: colors.text }]}>{title}</Text>
        {onActionPress && !isEmpty ? (
          <Pressable onPress={onActionPress} accessibilityRole="link" accessibilityLabel={`${actionLabel}: ${title}`}>
            {({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => (
              <Text
                style={[
                  Typography.label,
                  { color: colors.primary, textDecorationLine: hovered ? "underline" : "none" },
                  focusRingStyle(focused, colors.focusRing) as TextStyle | null,
                ]}
              >
                {actionLabel}
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>
      {isEmpty ? (
        <Text
          style={[
            Typography["body-sm"],
            { color: colors.textMuted, textAlign: "center", paddingVertical: 28, paddingHorizontal: 16 },
          ]}
        >
          {emptyMessage ?? "Nothing here yet."}
        </Text>
      ) : (
        <View style={padded ? { padding: 16 } : undefined}>{children}</View>
      )}
    </View>
  );
};

/** A plain section heading, for content that is already made of cards (e.g. the ad feed). */
export const HubHeading: React.FC<{ title: string; count?: number }> = ({ title, count }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
      <Text style={[Typography["title-sm"], { color: colors.text }]}>{title}</Text>
      {count !== undefined ? (
        <Text style={[Typography.label, { color: colors.textMuted, fontVariant: ["tabular-nums"] }]}>{count}</Text>
      ) : null}
    </View>
  );
};

// ---------------------------------------------------------------------------
// Overview (replaces the three tinted stat blocks)
// ---------------------------------------------------------------------------

export interface HubStatItem {
  label: string;
  value: number | string;
  /** A small dot, so the state reads without a coloured block. */
  tone?: "success" | "info" | "warning" | "neutral";
  onPress?: () => void;
}

export const HubStats: React.FC<{ title?: string; items: HubStatItem[] }> = ({ title = "Overview", items }) => {
  const { colors } = useTheme();
  const dot = (tone: HubStatItem["tone"]) =>
    tone === "success"
      ? colors.success
      : tone === "warning"
        ? colors.warning
        : tone === "info"
          ? colors.primary
          : colors.textMuted;

  return (
    <HubCard title={title}>
      {items.map((item, index) => (
        <Pressable
          key={item.label}
          onPress={item.onPress}
          disabled={!item.onPress}
          accessibilityRole={item.onPress ? "button" : undefined}
          accessibilityLabel={`${item.label}: ${item.value}`}
        >
          {({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => (
            <View
              style={[
                {
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 16,
                  height: 44,
                  backgroundColor: hovered && item.onPress ? colors.surfaceSunken : "transparent",
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.divider,
                },
                focusRingStyle(focused, colors.focusRing),
              ]}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot(item.tone) }} />
                <Text style={[Typography.body, { color: colors.text }]}>{item.label}</Text>
              </View>
              <Text style={[Typography["title-sm"], { color: colors.text, fontVariant: ["tabular-nums"] }]}>
                {item.value}
              </Text>
            </View>
          )}
        </Pressable>
      ))}
    </HubCard>
  );
};

// ---------------------------------------------------------------------------
// Quick actions
// ---------------------------------------------------------------------------

export interface HubActionItem {
  label: string;
  description?: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress: () => void;
  /** Overrides the list accent, for lists that span several features (Home). */
  accent?: string;
}

/** One accent for the whole list — the feature's own colour (FeatureColors). */
export const HubActions: React.FC<{ title?: string; accent: string; items: HubActionItem[] }> = ({
  title = "Quick actions",
  accent,
  items,
}) => {
  const { colors } = useTheme();
  return (
    <HubCard title={title}>
      {items.map((item, index) => (
        <Pressable key={item.label} onPress={item.onPress} accessibilityRole="button" accessibilityLabel={item.label}>
          {({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => (
            <View
              style={[
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  backgroundColor: hovered ? colors.surfaceSunken : "transparent",
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.divider,
                },
                focusRingStyle(focused, colors.focusRing),
              ]}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: Radii.sm,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: (item.accent ?? accent) + "1F",
                }}
              >
                <MaterialCommunityIcons name={item.icon} size={20} color={item.accent ?? accent} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[Typography.body, { color: colors.text, fontWeight: "500" }]} numberOfLines={1}>
                  {item.label}
                </Text>
                {item.description ? (
                  <Text style={[Typography["body-sm"], { color: colors.textMuted }]} numberOfLines={1}>
                    {item.description}
                  </Text>
                ) : null}
              </View>
              <MaterialCommunityIcons name="chevron-right" size={18} color={hovered ? colors.text : colors.textMuted} />
            </View>
          )}
        </Pressable>
      ))}
    </HubCard>
  );
};

// ---------------------------------------------------------------------------
// Search entry
// ---------------------------------------------------------------------------

export const HubSearch: React.FC<{ placeholder: string; onPress: () => void }> = ({ placeholder, onPress }) => {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="search" accessibilityLabel={placeholder}>
      {({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => (
        <View
          style={[
            {
              height: 40,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 12,
              borderRadius: Radii.sm,
              borderWidth: 1,
              borderColor: hovered ? colors.borderStrong : colors.border,
              backgroundColor: colors.surface,
            },
            focusRingStyle(focused, colors.focusRing),
          ]}
        >
          <MaterialCommunityIcons name="magnify" size={18} color={colors.textMuted} />
          <Text style={[Typography.body, { color: colors.textMuted }]}>{placeholder}</Text>
        </View>
      )}
    </Pressable>
  );
};
