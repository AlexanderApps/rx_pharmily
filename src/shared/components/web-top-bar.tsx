import React from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { router, usePathname } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import NotificationBell from "@/features/notifications/components/notification-bell";
import { useTopBarRefreshStore } from "@/shared/hooks/use-topbar-refresh";
import { noSelectStyle } from "@/shared/constants/text-selection";
import { openGlobalSearch } from "@/shared/hooks/use-global-search";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { Typography } from "@/shared/constants/typography";
import { useMobileSidebarStore } from "@/shared/hooks/use-mobile-sidebar";
import { focusRingStyle } from "@/shared/constants/state-layer";
import { topBarSection, useTopBarShowsTitle, useTopBarSlots } from "@/shared/hooks/use-top-bar-slots";
import WebAccountMenu from "@/shared/components/web-account-menu";

const WebTopBar: React.FC = () => {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const toggleMobileSidebar = useMobileSidebarStore((state) => state.toggle);
  const onRefresh = useTopBarRefreshStore((state) => state.onRefresh);
  const isRefreshing = useTopBarRefreshStore((state) => state.isRefreshing);
  const showsTitle = useTopBarShowsTitle();
  const setTitleSlot = useTopBarSlots((state) => state.setTitle);
  const setActionsSlot = useTopBarSlots((state) => state.setActions);
  // Home registers this and stays mounted behind other pages, where it isn't theirs to show.
  const pathname = usePathname();
  const isHome = pathname === "/";
  // For pages without a header of their own, such as "Verification required".
  const hasHeader = useTopBarSlots((state) => state.headers > 0);
  const showRefresh = !!onRefresh && (breakpoint === "compact" || isHome);
  const isMac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform ?? "");

  const searchField = (
    <Pressable
      onPress={openGlobalSearch}
      accessibilityRole="button"
      accessibilityLabel="Search"
      className={showsTitle ? "w-60" : "flex-1 min-w-[160px] max-w-sm"}
    >
      {({ focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
        // The look sits on this View: a style function on a Pressable with a className is dropped.
        <View
          className="h-9 flex-row items-center gap-2 rounded-lg px-3"
          style={[{ backgroundColor: colors.backgroundElement }, focusRingStyle(focused, colors.focusRing)]}
        >
          <MaterialCommunityIcons name="magnify" size={16} color={colors.textSecondary} />
          <Text className="flex-1 text-[13px]" style={{ color: colors.textSecondary, ...noSelectStyle }}>
            Search
          </Text>
          <View className="rounded px-1.5 py-0.5" style={{ backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: colors.textSecondary, fontSize: 10, ...noSelectStyle }}>{isMac ? "⌘K" : "Ctrl+K"}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );

  return (
    <View
      role="banner"
      className="h-16 flex-row items-center justify-between px-6"
      // zIndex lifts the account menu popover above the routed content
      // below (react-native-web Views each form their own stacking context).
      style={{ backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border, zIndex: 20 }}
    >
      {showsTitle ? (
        // Filled by the page in front (top-bar-header.web.tsx).
        <View className="flex-1" style={{ minWidth: 0 }}>
          <View ref={setTitleSlot} style={{ minWidth: 0 }} />
          {!hasHeader && (
            <Text numberOfLines={1} style={[Typography["title-sm"], { color: colors.text }]}>
              {topBarSection(pathname)?.label}
            </Text>
          )}
        </View>
      ) : (
      <View className="flex-1 flex-row items-center gap-3">
        {breakpoint === "compact" && (
          <Pressable
            onPress={toggleMobileSidebar}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            className="h-9 w-9 items-center justify-center rounded-lg"
            style={{ backgroundColor: colors.backgroundElement }}
          >
            <MaterialCommunityIcons name="menu" size={19} color={colors.text} />
          </Pressable>
        )}
        {breakpoint === "compact" ? (
          // A text input shrinking to fit alongside the menu toggle and
          // the 3-icon group on the right was the actual problem being
          // fixed — narrow enough to look cramped or clipped, not just
          // "a little tight". Collapsing to the same icon-only treatment
          // already used for refresh/chat/notification is both cleaner
          // and consistent, rather than trying to make a shrinking text
          // input look acceptable at every width down to phone-sized.
          <Pressable
            onPress={openGlobalSearch}
            accessibilityRole="button"
            accessibilityLabel="Search"
            className="h-9 w-9 items-center justify-center rounded-lg"
            style={{ backgroundColor: colors.backgroundElement }}
          >
            <MaterialCommunityIcons name="magnify" size={17} color={colors.text} />
          </Pressable>
        ) : (
          searchField
        )}
      </View>
      )}

      <View className="flex-row items-center gap-3 ml-4">
        {showsTitle && <View ref={setActionsSlot} />}
        {showsTitle &&
          (breakpoint === "wide" ? (
            searchField
          ) : (
            <Pressable
              onPress={openGlobalSearch}
              accessibilityRole="button"
              accessibilityLabel="Search"
              hitSlop={4}
              className="h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: colors.backgroundElement }}
            >
              <MaterialCommunityIcons name="magnify" size={17} color={colors.text} />
            </Pressable>
          ))}
        {showRefresh && (
          <Pressable
            onPress={onRefresh}
            disabled={isRefreshing}
            accessibilityRole="button"
            accessibilityLabel="Refresh"
            accessibilityState={{ disabled: isRefreshing, busy: isRefreshing }}
            aria-disabled={isRefreshing}
            aria-busy={isRefreshing}
            hitSlop={4}
            className="h-9 w-9 items-center justify-center rounded-full"
            style={{ backgroundColor: colors.backgroundElement, opacity: isRefreshing ? 0.6 : 1 }}
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <MaterialCommunityIcons name="refresh" size={17} color={colors.text} />
            )}
          </Pressable>
        )}
        <Pressable
          onPress={() => router.push("/chat")}
          accessibilityRole="button"
          accessibilityLabel="Chat"
          hitSlop={4}
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: colors.backgroundElement }}
        >
          <MaterialCommunityIcons name="chat-outline" size={17} color={colors.text} />
        </Pressable>
        <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: colors.backgroundElement }}>
          <NotificationBell size={17} />
        </View>
        <WebAccountMenu />
      </View>
    </View>
  );
};

export default WebTopBar;
