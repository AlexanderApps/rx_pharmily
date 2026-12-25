import React, { useLayoutEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
// @ts-expect-error react-dom ships no types and @types/react-dom isn't installed
import { createPortal } from "react-dom";
import { router, useIsFocused, usePathname, type Href } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { useDesktopWeb } from "@/shared/hooks/use-breakpoint";
import { topBarSection, useTopBarSlots } from "@/shared/hooks/use-top-bar-slots";
import { Typography } from "@/shared/constants/typography";
import { focusRingStyle } from "@/shared/constants/state-layer";
import type { TopBarHeaderProps } from "@/shared/components/top-bar-header";

// The route a screen was opened on. usePathname() follows whichever page is in
// front, but a page further back in the stack is still mounted.
function useOwnPathname(): string {
  const pathname = usePathname();
  const [own] = useState(pathname);
  return own;
}

/** True when this page's header goes in the top bar, so it should draw none itself. */
export function useHeaderInTopBar(): boolean {
  const isDesktop = useDesktopWeb();
  const pathname = useOwnPathname();
  return isDesktop && !!topBarSection(pathname);
}

const TopBarHeader: React.FC<TopBarHeaderProps> = ({ title, subtitle, actions, parents }) => {
  const { colors } = useTheme();
  const isFocused = useIsFocused();
  const pathname = useOwnPathname();
  const titleSlot = useTopBarSlots((state) => state.title);
  const actionsSlot = useTopBarSlots((state) => state.actions);
  const section = topBarSection(pathname);
  const isLanding = pathname === section?.href;
  const above = parents?.length ? parents : section && !isLanding ? [section] : [];

  const addHeader = useTopBarSlots((state) => state.addHeader);
  useLayoutEffect(() => (isFocused ? addHeader() : undefined), [isFocused, addHeader]);

  // Earlier pages stay mounted behind this one; only the one in front may fill the bar.
  if (!isFocused) return null;

  return (
    <>
      {titleSlot &&
        createPortal(
          <View style={{ minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", minWidth: 0 }}>
              {above.map((parent) => (
                <View key={parent.label} style={{ flexDirection: "row", alignItems: "center", flexShrink: 0 }}>
                  <Pressable
                    onPress={() => parent.href && router.push(parent.href as Href)}
                    accessibilityRole="link"
                    className="cursor-pointer hover:underline"
                  >
                    {({ focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
                      <Text
                        style={[
                          Typography["title-sm"],
                          { color: colors.textSecondary, fontWeight: "400" },
                          focusRingStyle(focused, colors.focusRing) as object | null,
                        ]}
                      >
                        {parent.label}
                      </Text>
                    )}
                  </Pressable>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={18}
                    color={colors.textSecondary}
                    style={{ marginHorizontal: 2 }}
                  />
                </View>
              ))}
              <Text
                role="heading"
                aria-level={1}
                numberOfLines={1}
                style={[Typography["title-sm"], { color: colors.text, flexShrink: 1, minWidth: 0 }]}
              >
                {title}
              </Text>
            </View>
            {subtitle ? (
              <Text numberOfLines={1} style={[Typography.label, { color: colors.textSecondary, fontWeight: "400" }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>,
          titleSlot,
        )}
      {actionsSlot &&
        actions &&
        createPortal(
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {actions}
            <View style={{ width: 1, height: 24, marginLeft: 4, backgroundColor: colors.border }} />
          </View>,
          actionsSlot,
        )}
    </>
  );
};

export default TopBarHeader;
