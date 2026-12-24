import React, { useEffect, useRef } from "react";
import { Pressable, ScrollView, Text, View, type ViewStyle } from "react-native";
import { useTheme } from "@/shared/hooks/use-theme";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { Typography } from "@/shared/constants/typography";
import { getElevation } from "@/shared/constants/elevation";
import IconButton from "@/shared/components/icon-button";
import type { SidePanelLayoutProps } from "@/shared/components/side-panel.types";

export type { SidePanelLayoutProps } from "@/shared/components/side-panel.types";

const PANEL_WIDTH = 400;

// react-native-web forwards these DOM-only props; RN's types lack them.
const asDomProps = (props: object) => props as object;

/**
 * Master-detail frame for list screens on web. At `wide` the panel docks
 * beside the list (the list narrows); at `regular` it slides over the list
 * with a scrim. The selected row lives in the URL (the caller passes `open`
 * and `onClose`), so the selection survives reload, back/forward and links.
 *
 * Keyboard: Escape closes, focus moves into the panel on open and returns to
 * the element that had it (usually the row) on close.
 */
export default function SidePanelLayout({
  open,
  onClose,
  title,
  subtitle,
  headerAccessory,
  panel,
  footer,
  children,
}: SidePanelLayoutProps) {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const docked = breakpoint === "wide";

  const panelRef = useRef<View>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      (panelRef.current as unknown as HTMLElement | null)?.focus?.();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  const panelNode = open ? (
    <View
      ref={panelRef}
      role="complementary"
      aria-label={title}
      {...asDomProps({ tabIndex: -1 })}
      style={
        [
          {
            width: PANEL_WIDTH,
            maxWidth: "100%",
            backgroundColor: colors.surface,
            borderLeftWidth: 1,
            borderLeftColor: colors.border,
            // Focus lands here programmatically; the outline would be noise.
            outlineStyle: "none",
          },
          docked ? null : ({ position: "absolute", top: 0, right: 0, bottom: 0, zIndex: 20 } as ViewStyle),
          docked ? null : getElevation(3),
        ] as ViewStyle[]
      }
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 14,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Text numberOfLines={2} style={{ ...Typography["title-sm"], color: colors.text }}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={2} style={{ ...Typography["body-sm"], color: colors.textSecondary }}>
              {subtitle}
            </Text>
          ) : null}
          {headerAccessory}
        </View>
        <IconButton icon="close" accessibilityLabel="Close panel" size={32} iconSize={18} onPress={onClose} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16 }}>
        {panel}
      </ScrollView>

      {footer ? (
        <View
          style={{
            padding: 16,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            gap: 8,
          }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      {open && !docked ? (
        <Pressable
          accessibilityLabel="Close panel"
          onPress={onClose}
          // Not a tab stop: Escape and the panel's own close button cover keyboards.
          {...asDomProps({ tabIndex: -1 })}
          style={
            {
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: "rgba(0,0,0,0.4)",
              zIndex: 10,
            } as ViewStyle
          }
        />
      ) : null}
      {panelNode}
    </View>
  );
}
