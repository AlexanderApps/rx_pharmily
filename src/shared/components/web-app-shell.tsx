import React, { useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useTheme } from "@/shared/hooks/use-theme";
import WebSidebar from "@/shared/components/web-sidebar";
import WebTopBar from "@/shared/components/web-top-bar";
import GlobalSearchModal from "@/shared/components/global-search-modal";
import { useGlobalSearchStore } from "@/shared/hooks/use-global-search";
import { usePathname } from "expo-router";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { CONTENT_WIDTHS } from "@/shared/components/max-width-layout";

// How wide a routed screen's column may get on desktop. Chat is a split pane
// and fills the space; tables, admin queues and the my-*/list-*/search-*
// screens use the wide column; everything else reads best at the standard one.
function contentMaxWidth(pathname: string): number | undefined {
  if (pathname === "/chat" || pathname.startsWith("/chat/")) return undefined;
  const last = pathname.split("/").filter(Boolean).pop() ?? "";
  if (
    pathname.startsWith("/admin") ||
    /^(my-|list-|search-)/.test(last) ||
    last === "kyc-review"
  ) {
    return CONTENT_WIDTHS.wide;
  }
  return CONTENT_WIDTHS.standard;
}

interface WebAppShellProps {
  children: React.ReactNode;
  // Login/signup have no signed-in user to populate the sidebar's account
  // section or the admin-gated nav with, and showing workspace navigation
  // before authentication doesn't make sense anyway — the root layout
  // sets this to false for those routes.
  showChrome?: boolean;
}

const MAIN_CONTENT_ID = "main-content";

// First focusable element in the document: invisible until it receives
// keyboard focus. Absolutely positioned, so it never affects layout.
const SkipToContentLink: React.FC = () => {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Skip to content"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => {
        if (typeof document === "undefined") return;
        document.getElementById(MAIN_CONTENT_ID)?.focus();
      }}
      style={
        {
          position: "absolute",
          top: 8,
          left: 8,
          zIndex: 100,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderRadius: 8,
          backgroundColor: colors.primary,
          opacity: focused ? 1 : 0,
          // Keeps it from capturing pointer clicks while hidden.
          pointerEvents: focused ? "auto" : "none",
        } as any
      }
    >
      <Text style={{ color: colors.onPrimary, fontSize: 13.5, fontWeight: "600" }}>Skip to content</Text>
    </Pressable>
  );
};

// This app was designed screen-by-screen for a phone, and the earlier
// approach here just centered that phone-shaped output in a fixed-width
// column on desktop — better than raw edge-to-edge stretching, but still
// visibly "a mobile app in a browser," not something that reads as a real
// web tool. For a pharmacy/hospital audience using this on a desktop
// workstation, that matters: this replaces the phone-frame with an actual
// web layout — persistent sidebar navigation (NativeTabs, used for the
// native bottom tab bar, doesn't meaningfully render on web at all) plus
// a top bar, with the routed screen's content filling the remaining width
// instead of being squeezed into a narrow column.
//
// Native is completely untouched: on iOS/Android this renders children
// directly with no sidebar, no extra chrome, nothing — exactly what
// existed before this component was introduced.
const WebAppShell: React.FC<WebAppShellProps> = ({ children, showChrome = true }) => {
  if (Platform.OS !== "web") {
    return <>{children}</>;
  }

  const { colors } = useTheme();
  const pathname = usePathname();
  const breakpoint = useBreakpoint();
  const maxWidth = breakpoint === "compact" ? undefined : contentMaxWidth(pathname);

  useEffect(() => {
    if (typeof window === "undefined" || !showChrome) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        useGlobalSearchStore.getState().toggle();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showChrome]);

  if (!showChrome) {
    return (
      <View className="flex-1 items-center" style={{ backgroundColor: breakpoint === "compact" ? colors.backgroundSecondary : colors.background, minHeight: "100dvh" as any }}>
        <View className="w-full flex-1" style={{ maxWidth: 480, backgroundColor: colors.background }}>
          {children}
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 flex-row" style={{ backgroundColor: colors.background, minHeight: "100dvh" as any }}>
      <SkipToContentLink />
      <WebSidebar />
      <View className="flex-1">
        <WebTopBar />
        {/* Deliberately no ScrollView or padding here — every individual
            screen already brings its own SafeAreaView, its own internal
            scroll container, and its own full-bleed header, all built
            assuming they own the whole viewport. Wrapping that in a
            second scroll container risks the exact nested-scroll conflict
            this session already hit (and fixed) once with FlatList inside
            ScrollView. The chrome here is additive; individual screens
            getting real web-appropriate padding/layout is deliberately
            left for the per-screen .web.tsx work described as "gradual
            merge where necessary," not forced on every screen at once. */}
        {/* id/role/tabIndex only: the skip link's focus target and the
            main landmark. No layout or scroll change. */}
        <View
          id={MAIN_CONTENT_ID}
          role="main"
          tabIndex={-1}
          className="flex-1"
          style={{ outlineStyle: "none" } as any}
        >
          {maxWidth ? (
            <View // overflow hidden: the stack card paints an edge shadow that shows as a line once the column is narrower than the page
            style={{ flex: 1, width: "100%", maxWidth, alignSelf: "center", overflow: "hidden" }}>{children}</View>
          ) : (
            children
          )}
        </View>
      </View>
      <GlobalSearchModal />
    </View>
  );
};

export default WebAppShell;
