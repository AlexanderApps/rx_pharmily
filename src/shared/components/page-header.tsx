import React from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { router, type Href } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { useBreakpoint } from "@/shared/hooks/use-breakpoint";
import { noSelectStyle } from "@/shared/constants/text-selection";
import { Radii } from "@/shared/constants/radii";
import { Typography } from "@/shared/constants/typography";
import { STATE_LAYER, focusRingStyle } from "@/shared/constants/state-layer";
import MaxWidthLayout, { type ContentSize } from "@/shared/components/max-width-layout";
import TopBarHeader, { useHeaderInTopBar } from "@/shared/components/top-bar-header";

export interface PageHeaderBreadcrumb {
  label: string;
  /** Omit on the last item (the current page); it is never a link. */
  href?: Href;
}

export interface PageHeaderPrimaryAction {
  label: string;
  onPress: () => void;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  disabled?: boolean;
  accessibilityLabel?: string;
}

interface PageHeaderProps {
  title: string;
  // The description the mobile titlebar used to carry — a facility
  // name, a status summary, a count, whatever that screen's subtitle
  // Text held. Preserved here rather than dropped, per the explicit
  // requirement this component exists to satisfy.
  subtitle?: string;
  // Defaults to router.back() — only needs overriding when a screen's
  // "back" should go somewhere more specific than history-back (rare;
  // most screens won't pass this).
  onBack?: () => void;
  // Screen-specific controls that used to live in the old mobile
  // header's row (a MoreMenu, a share button, etc). WebTopBar already
  // owns the persistent search/notifications — this is only for
  // whatever a specific screen needs beyond that.
  actions?: React.ReactNode;
  // --- Page-frame props (web only) -------------------------------------
  // Supplying any of breadcrumbs / primaryAction / tabs switches the web
  // render to the page frame (surface, breadcrumb row, `title` type token,
  // one labelled primary button, tab strip). With none of them the
  // original markup below renders unchanged, and native always renders
  // the original markup. Breadcrumbs are an additional affordance: they
  // never alter router.back() or the browser history.
  breadcrumbs?: PageHeaderBreadcrumb[];
  primaryAction?: PageHeaderPrimaryAction;
  tabs?: React.ReactNode;
  /** Width cap for the frame's content (centered). Default "standard". */
  contentSize?: ContentSize;
}

const PrimaryActionButton: React.FC<{ action: PageHeaderPrimaryAction }> = ({ action }) => {
  const { colors } = useTheme();
  const disabled = !!action.disabled;
  return (
    <Pressable
      onPress={action.onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={action.accessibilityLabel ?? action.label}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
    >
      {({ hovered, pressed, focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
        <View
          style={[
            {
              height: 36,
              borderRadius: Radii.sm,
              paddingHorizontal: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              backgroundColor: colors.primary,
              opacity: disabled ? 0.4 : 1,
              overflow: "hidden",
            },
            focusRingStyle(focused, colors.focusRing),
          ]}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: colors.onPrimary,
              opacity: disabled ? 0 : pressed ? STATE_LAYER.pressed : hovered ? STATE_LAYER.hover : 0,
            }}
          />
          {action.icon ? (
            <MaterialCommunityIcons name={action.icon} size={18} color={colors.onPrimary} />
          ) : null}
          <Text
            style={{ color: colors.onPrimary, fontSize: 14, lineHeight: 20, fontWeight: "600", ...noSelectStyle }}
            numberOfLines={1}
          >
            {action.label}
          </Text>
        </View>
      )}
    </Pressable>
  );
};

const PageHeaderFrame: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  actions,
  breadcrumbs,
  primaryAction,
  tabs,
  contentSize = "standard",
}) => {
  const { colors } = useTheme();
  const breakpoint = useBreakpoint();
  const px = breakpoint === "compact" ? 16 : 24;
  const inTopBar = useHeaderInTopBar();

  // Title and buttons go in the top bar; tabs belong to the page and stay in it.
  if (inTopBar) {
    return (
      <>
        <TopBarHeader
          title={title}
          subtitle={subtitle}
          parents={breadcrumbs?.slice(0, -1)}
          actions={
            actions || primaryAction ? (
              <>
                {actions}
                {primaryAction ? <PrimaryActionButton action={primaryAction} /> : null}
              </>
            ) : undefined
          }
        />
        {tabs ? (
          <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: px, paddingTop: 8 }}>
            <MaxWidthLayout size={contentSize}>{tabs}</MaxWidthLayout>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <View
      // No band of its own: the top bar is the only bar. The title sits on the
      // page background; a divider appears only when tabs hang off it.
      style={{
        backgroundColor: "transparent",
        borderBottomWidth: tabs ? 1 : 0,
        borderBottomColor: colors.border,
        paddingHorizontal: px,
      }}
    >
      <MaxWidthLayout size={contentSize}>
        <View style={{ paddingTop: 20, gap: 4 }}>
          {breadcrumbs && breadcrumbs.length > 0 ? (
            <View
              role="navigation"
              aria-label="Breadcrumb"
              style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4 }}
            >
              {breadcrumbs.map((crumb, i) => {
                const isLast = i === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${crumb.label}-${i}`}>
                    {isLast || !crumb.href ? (
                      <Text
                        aria-current={isLast ? "page" : undefined}
                        style={{
                          ...Typography.label,
                          color: isLast ? colors.text : colors.textSecondary,
                        }}
                      >
                        {crumb.label}
                      </Text>
                    ) : (
                      <Pressable
                        onPress={() => router.push(crumb.href as Href)}
                        accessibilityRole="link"
                        className="cursor-pointer hover:underline"
                      >
                        {({ focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
                          <Text
                            style={[
                              { ...Typography.label, color: colors.textSecondary },
                              focusRingStyle(focused, colors.focusRing) as object | null,
                            ]}
                          >
                            {crumb.label}
                          </Text>
                        )}
                      </Pressable>
                    )}
                    {!isLast && (
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={14}
                        color={colors.textSecondary}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </View>
          ) : null}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              paddingBottom: tabs ? 8 : 4,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                role="heading"
                aria-level={1}
                style={{ ...Typography.title, color: colors.text }}
                numberOfLines={1}
              >
                {title}
              </Text>
              {subtitle ? (
                <Text
                  style={{ ...Typography.body, color: colors.textSecondary }}
                  numberOfLines={1}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {(actions || primaryAction) && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {actions}
                {primaryAction ? <PrimaryActionButton action={primaryAction} /> : null}
              </View>
            )}
          </View>

          {tabs ? <View>{tabs}</View> : null}
        </View>
      </MaxWidthLayout>
    </View>
  );
};

// Renders below WebTopBar (see web-app-shell.tsx) — the persistent
// search/notification bar stays there; this is what identifies which
// specific screen the user is on, replacing the mobile back-arrow +
// centered-title pattern with something that reads as a page header on
// a desktop rather than a resized phone screen. A text back-link plus a
// left-aligned title/subtitle is deliberately the shape here, not
// another icon-only affordance — see the app's own reasoning on this:
// the browser's native back button and the sidebar are both already
// available regardless, so this is a discoverable in-page option, not
// the only way back.
//
// Screens render this ALONGSIDE their existing mobile header (guarded
// by Platform.OS), not as a replacement for it — the native path stays
// completely untouched, matching every other item in this plan.
const PageHeader: React.FC<PageHeaderProps> = (props) => {
  const { title, subtitle, onBack, actions, breadcrumbs, primaryAction, tabs } = props;
  const { colors } = useTheme();
  const handleBack = onBack ?? (() => router.back());

  if (Platform.OS === "web" && (breadcrumbs || primaryAction || tabs)) {
    return <PageHeaderFrame {...props} />;
  }

  return (
    <View
      className="flex-row items-center justify-between gap-4 px-6 py-4 border-b"
      style={{ borderBottomColor: colors.border }}
    >
      <View className="flex-1 gap-1">
        <Pressable
          onPress={handleBack}
          className="flex-row items-center gap-1 self-start cursor-pointer hover:opacity-70"
          hitSlop={8}
        >
          <MaterialCommunityIcons name="arrow-left" size={14} color={colors.textSecondary} />
          <Text className="text-xs font-medium" style={{ color: colors.textSecondary, ...noSelectStyle }}>
            Back
          </Text>
        </Pressable>
        <Text className="text-xl font-bold" style={{ color: colors.text }} numberOfLines={1}>
          {title}
        </Text>
        {subtitle && (
          <Text className="text-sm" style={{ color: colors.textSecondary }} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {actions && <View className="flex-row items-center gap-2">{actions}</View>}
    </View>
  );
};

export default PageHeader;
