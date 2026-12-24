import React from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { router, usePathname } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import LogoMark from "@/shared/components/logo-mark";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import { usePermissionsStore } from "@/features/auth/hooks/use-permissions";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { isAdminRole } from "@/features/auth/types/auth.types";
import { noSelectStyle } from "@/shared/constants/text-selection";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { useMobileSidebarStore } from "@/shared/hooks/use-mobile-sidebar";
import { useSidebarCollapsed, SIDEBAR_WIDTH_EXPANDED } from "@/shared/hooks/use-sidebar-state";
import { useAdminPendingCounts } from "@/features/profile/hooks/use-admin-pending-counts";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

interface NavItem {
  label: string;
  href: string;
  icon: IconName;
  matchPrefixes: string[];
  // Paths under matchPrefixes that belong to another item (the Admin Hub
  // would otherwise stay highlighted on every admin queue).
  excludePrefixes?: string[];
  // Pending-work count shown as a badge. 0 or undefined shows nothing.
  badge?: number;
  // Category feature key, mirroring the exact hasFeature(...) keys used by
  // (tabs)/services.tsx. Items without one keep their own rule.
  feature?: string;
}

const PRIMARY_NAV: NavItem[] = [
  { label: "Home", href: "/(tabs)", icon: "home-outline", matchPrefixes: ["/(tabs)/index", "/(tabs)"] },
  // Same as the native Services tab: not feature-gated.
  { label: "Services", href: "/(tabs)/services", icon: "view-grid-outline", matchPrefixes: ["/services", "/(tabs)/services"] },
  { label: "Community", href: "/posts", icon: "account-group-outline", matchPrefixes: ["/posts"] },
  { label: "Bookmarks", href: "/bookmarks", icon: "bookmark-outline", matchPrefixes: ["/bookmarks"] },
];

const WORKSPACE_NAV: NavItem[] = [
  { label: "RxRFQs", href: "/rfqs", icon: "file-document-outline", matchPrefixes: ["/rfqs"], feature: "RxRFQ" },
  { label: "Donations", href: "/donations", icon: "heart-outline", matchPrefixes: ["/donations"], feature: "Donations" },
  { label: "MediScope", href: "/mediscope", icon: "heart-search", matchPrefixes: ["/mediscope"], feature: "MediScope" },
  { label: "RxLink", href: "/rxlink", icon: "pill", matchPrefixes: ["/rxlink"], feature: "RxLink" },
  { label: "RxJobs", href: "/jobs", icon: "office-building-outline", matchPrefixes: ["/jobs"], feature: "Jobs" },
  { label: "RxAds", href: "/ads", icon: "bullhorn-outline", matchPrefixes: ["/ads"], feature: "Ads" },
  { label: "RxChat", href: "/chat", icon: "chat-outline", matchPrefixes: ["/chat"], feature: "RxChat" },
  { label: "Formulary", href: "/formulary", icon: "clipboard-plus-outline", matchPrefixes: ["/formulary"], feature: "Formulary" },
  { label: "RxVitals", href: "/vitals", icon: "heart-pulse", matchPrefixes: ["/vitals"], feature: "RxVital" },
  { label: "RxHelp", href: "/help", icon: "lifebuoy", matchPrefixes: ["/help"], feature: "RxHelp" },
];

// Its own section (mirroring services.tsx's separate "Utilities"
// heading) rather than folded into WORKSPACE_NAV — gated on its own
// price_checker grant specifically, not showFullNav/home_feed. They
// happen to be granted to the same roles today, but an admin could
// edit either independently later via role-permissions.tsx, and a
// dedicated check stays correct if that ever diverges.
const UTILITIES_NAV: NavItem[] = [
  { label: "Price Checker", href: "/utilities/price-checker", icon: "cash-check", matchPrefixes: ["/utilities/price-checker"] },
];

// Review queues with a pending-count badge, shown above the hub link. Only
// queues that have a count in the admin hub belong here.
const ADMIN_QUEUE_ITEMS: { item: NavItem; countKey: "kyc" | "facilityOrg" | "ads" | "rxlink" }[] = [
  {
    countKey: "kyc",
    item: { label: "KYC Review", href: "/profile/kyc-review", icon: "shield-check-outline", matchPrefixes: ["/profile/kyc-review"] },
  },
  {
    countKey: "facilityOrg",
    item: { label: "Facility & Org", href: "/admin/facility-org-requests", icon: "domain", matchPrefixes: ["/admin/facility-org-requests"] },
  },
  {
    countKey: "ads",
    item: { label: "Ad Moderation", href: "/admin/ads-moderation", icon: "bullhorn-variant-outline", matchPrefixes: ["/admin/ads-moderation"] },
  },
  {
    countKey: "rxlink",
    item: { label: "RxLink Requests", href: "/admin/rxlink-requests", icon: "pill", matchPrefixes: ["/admin/rxlink-requests"] },
  },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.excludePrefixes?.some((p) => pathname === p || pathname.startsWith(p + "/"))) return false;
  return item.matchPrefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

// Collapsed-state persistence (localStorage, SSR-guarded) now lives in
// use-sidebar-state.ts so useContentWidth shares the same state.

const WebSidebar: React.FC = () => {
  const { colors } = useTheme();
  const pathname = usePathname();
  const user = useProfileStore((state) => state.user);
  const hasFeature = usePermissionsStore((state) => state.hasFeature);
  const hasFetchedFeatures = usePermissionsStore((state) => state.hasFetchedFeatures);
  const isAdmin = useAuthStore((state) => isAdminRole(state.profile?.accountRole));
  const kycStatus = user.kyc.status;
  const adminCounts = useAdminPendingCounts(isAdmin);
  // Distinguishes "still might become a professional" (pending/
  // rejected — show everything, gated appropriately once they try to
  // use it) from "confirmed not one" — unverified (never tried) and
  // verified-but-not-a-pharmacist/PSS both mean the 7 professional
  // features stay hidden, same reasoning as the home feed's own split.
  const isPursuingVerification = kycStatus === "pending" || kycStatus === "rejected";
  // Whether the 7 professional nav items show is now an explicit,
  // admin-editable grant (role_features' home_feed entry) — see
  // index.tsx's own comment on this and role-permissions.tsx for where
  // a superadmin edits it. Guarded by hasFetchedFeatures for the same
  // reason index.tsx's own hasProfileLoaded guard exists — myFeatures
  // starts empty until fetchMyFeatures resolves.
  const hasProfessionalAccess = hasFeature("home_feed");
  const showFullNav = (hasFetchedFeatures && hasProfessionalAccess) || isPursuingVerification;
  // Per-category gate (mirrors services.tsx). Applied on top of the old
  // visibility rule, so it can only hide items. Fails closed until
  // features are fetched. KYC pending/rejected users are exempt: they keep
  // the full workspace nav exactly as before (deliberate guidance toward
  // verification).
  const hasCategoryAccess = (item: NavItem) =>
    isPursuingVerification || !item.feature || (hasFetchedFeatures && hasFeature(item.feature));
  const visiblePrimaryNav = showFullNav
    ? PRIMARY_NAV
    : PRIMARY_NAV.filter((item) => item.href === "/(tabs)" || item.href === "/(tabs)/services");
  const visibleWorkspaceNav = (showFullNav
    ? WORKSPACE_NAV
    : WORKSPACE_NAV.filter((item) => ["/rxlink", "/vitals", "/help"].includes(item.href))
  ).filter(hasCategoryAccess);
  const visibleUtilitiesNav = (!hasFetchedFeatures || hasFeature("price_checker")) ? UTILITIES_NAV : [];
  const breakpoint = useBreakpoint();
  const isCompact = breakpoint === "compact";
  const mobileOpen = useMobileSidebarStore((state) => state.isOpen);
  const closeMobileSidebar = useMobileSidebarStore((state) => state.close);
  // Resolved collapsed state: false on the compact drawer (the rail is a
  // space-saving feature for a sidebar sharing space with content), else
  // the stored preference, else the breakpoint default (rail at regular,
  // expanded at wide). Persisted by setCollapsed.
  const { collapsed, setCollapsed, width: sidebarWidth } = useSidebarCollapsed();

  const initials = (user.fullName || "?")
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const renderItem = (item: NavItem) => {
    const active = isActive(pathname, item);

    return (
      <Pressable
        key={item.href}
        onPress={() => {
          router.navigate(item.href as any);
          if (isCompact) closeMobileSidebar();
        }}
        accessibilityRole="button"
        accessibilityLabel={item.badge ? `${item.label}, ${item.badge} pending` : item.label}
        aria-current={active ? "page" : undefined}
        className={`
          group mx-2 mb-0.5 flex-row items-center rounded-xl
          ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}
          hover:opacity-90 active:opacity-80
        `}
        style={{
          backgroundColor: active ? colors.primary + "18" : "transparent",
        }}
        // @ts-expect-error web-only hover styles via NativeWind
        dataSet={{ tooltip: collapsed ? item.label : undefined }}
      >
        {({ hovered, pressed }: { hovered?: boolean; pressed?: boolean }) => (
          <>
            <View
              className="items-center justify-center rounded-lg"
              style={{
                width: 32,
                height: 32,
                backgroundColor:
                  active
                    ? colors.primary + "22"
                    : hovered || pressed
                      ? colors.backgroundElement
                      : "transparent",
              }}
            >
              <MaterialCommunityIcons
                name={item.icon}
                size={18}
                color={active ? colors.primary : colors.textSecondary}
              />
            </View>

            {!collapsed && (
              <Text
                className="flex-1 text-[13.5px]"
                style={{
                  color: active ? colors.primary : colors.text,
                  fontWeight: active ? "700" : "500",
                  ...noSelectStyle,
                }}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            )}

            {!!item.badge && !collapsed && (
              <View
                className="min-w-[20px] h-5 items-center justify-center rounded-full px-1.5"
                style={{ backgroundColor: colors.error }}
              >
                <Text className="text-[11px] font-bold text-white" style={noSelectStyle}>
                  {item.badge > 99 ? "99+" : item.badge}
                </Text>
              </View>
            )}
            {!!item.badge && collapsed && (
              <View
                className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: colors.error }}
              />
            )}

            {/* Active indicator bar */}
            {active && !collapsed && (
              <View
                className="absolute left-0 h-5 w-[3px] rounded-r-full"
                style={{ backgroundColor: colors.primary }}
              />
            )}
          </>
        )}
      </Pressable>
    );
  };

  // Compact + closed: the sidebar takes zero space, exactly as if it
  // weren't rendered at all — WebAppShell's flex row collapses around
  // it with no gap left behind.
  if (isCompact && !mobileOpen) {
    return null;
  }

  return (
    <>
      {/* Compact + open: a backdrop behind the drawer, dismissible by
          tapping anywhere outside it — same "tap outside to close"
          convention as every Modal-based sheet elsewhere in this app. */}
      {isCompact && (
        <Pressable
          onPress={closeMobileSidebar}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          style={
            {
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.5)",
              zIndex: 40,
            } as any
          }
        />
      )}
      <View
        role="navigation"
        aria-label="Main navigation"
        className="h-full shrink-0 transition-all"
        style={{
          // sidebarWidth is 0 on the compact drawer, which is always
          // expanded, so fall back to the expanded width there.
          width: sidebarWidth || SIDEBAR_WIDTH_EXPANDED,
          backgroundColor: colors.backgroundSecondary,
          borderRightWidth: 1,
          borderRightColor: colors.border,
          ...(isCompact
            ? ({ position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 41 } as any)
            : null),
        }}
      >
      {/* Brand + collapse toggle */}
      <View
        className={`flex-row items-center py-5 ${collapsed ? "justify-center px-2" : "justify-between px-4"}`}
      >
        <View className={`flex-row items-center gap-2.5 ${collapsed ? "justify-center" : ""}`}>
          <LogoMark size={collapsed ? 32 : 36} />
          {!collapsed && (
            <Text className="text-[17px] font-extrabold tracking-tight" style={{ color: colors.text, ...noSelectStyle }}>
              RxPharmily
            </Text>
          )}
        </View>

        {!collapsed && (
          <Pressable
            onPress={() => setCollapsed(true)}
            accessibilityRole="button"
            accessibilityLabel="Collapse sidebar"
            aria-expanded={true}
            className="h-8 w-8 items-center justify-center rounded-lg hover:opacity-80 active:opacity-70"
            style={{ backgroundColor: colors.backgroundElement }}
          >
            <MaterialCommunityIcons name="chevron-left" size={18} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      {/* Expand button when collapsed */}
      {collapsed && (
        <Pressable
          onPress={() => setCollapsed(false)}
          accessibilityRole="button"
          accessibilityLabel="Expand sidebar"
          aria-expanded={false}
          className="mx-auto mb-3 h-8 w-8 items-center justify-center rounded-lg hover:opacity-80 active:opacity-70"
          style={{ backgroundColor: colors.backgroundElement }}
        >
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.textSecondary} />
        </Pressable>
      )}

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="mb-1">{visiblePrimaryNav.map(renderItem)}</View>

        {!collapsed && (
          <Text
            className="mb-1.5 ml-5 mt-5 text-[10px] font-bold uppercase tracking-widest"
            style={{ color: colors.textSecondary, ...noSelectStyle }}
          >
            Workspace
          </Text>
        )}
        {collapsed && <View className="mx-4 my-3 h-px" style={{ backgroundColor: colors.border }} />}

        <View>{visibleWorkspaceNav.map(renderItem)}</View>

        {visibleUtilitiesNav.length > 0 && (
          <>
            {!collapsed ? (
              <Text
                className="mb-1.5 ml-5 mt-5 text-[10px] font-bold uppercase tracking-widest"
                style={{ color: colors.textSecondary, ...noSelectStyle }}
              >
                Utilities
              </Text>
            ) : (
              <View className="mx-4 my-3 h-px" style={{ backgroundColor: colors.border }} />
            )}
            <View>{visibleUtilitiesNav.map(renderItem)}</View>
          </>
        )}

        {isAdmin && (
          <>
            {!collapsed ? (
              <Text
                className="mb-1.5 ml-5 mt-5 text-[10px] font-bold uppercase tracking-widest"
                style={{ color: colors.textSecondary, ...noSelectStyle }}
              >
                Admin
              </Text>
            ) : (
              <View className="mx-4 my-3 h-px" style={{ backgroundColor: colors.border }} />
            )}
            {ADMIN_QUEUE_ITEMS.map((q) => renderItem({ ...q.item, badge: adminCounts[q.countKey] }))}
            {renderItem({
              label: "Admin Hub",
              href: "/admin",
              icon: "shield-crown-outline",
              matchPrefixes: ["/admin"],
              excludePrefixes: ADMIN_QUEUE_ITEMS.flatMap((q) => q.item.matchPrefixes),
            })}
          </>
        )}
      </ScrollView>

      {/* Account summary */}
      <Pressable
        onPress={() => router.navigate("/(tabs)/account")}
        accessibilityRole="button"
        accessibilityLabel={user.fullName ? `Account: ${user.fullName}` : "My Account"}
        className={`
          flex-row items-center border-t
          ${collapsed ? "justify-center px-2 py-3.5" : "gap-3 px-3.5 py-3.5"}
          hover:opacity-90 active:opacity-80
        `}
        style={{ borderTopColor: colors.border }}
      >
        {({ hovered }: { hovered?: boolean }) => (
          <>
            <View
              className="h-9 w-9 items-center justify-center rounded-full"
              style={{
                backgroundColor: user.avatarColor || colors.primary,
                opacity: hovered ? 0.9 : 1,
              }}
            >
              <Text className="text-[12px] font-bold text-white" style={user.avatarColor ? noSelectStyle : { ...noSelectStyle, color: colors.onPrimary }}>{initials}</Text>
            </View>

            {!collapsed && (
              <>
                <View className="flex-1">
                  <Text
                    className="text-[13px] font-semibold"
                    numberOfLines={1}
                    style={{ color: colors.text }}
                  >
                    {user.fullName || "My Account"}
                  </Text>
                  <Text
                    className="text-[11px]"
                    numberOfLines={1}
                    style={{ color: colors.textSecondary }}
                  >
                    {user.email}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={16}
                  color={colors.textSecondary}
                />
              </>
            )}
          </>
        )}
      </Pressable>
      </View>
    </>
  );
};

export default WebSidebar;