import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, type PressableStateCallbackType, type ViewStyle } from "react-native";
import { router } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import type { ThemeMode } from "@/shared/hooks/use-theme-store";
import { useProfileStore } from "@/features/profile/hooks/use-profile-data";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import { noSelectStyle } from "@/shared/constants/text-selection";
import { Radii } from "@/shared/constants/radii";
import { Elevation } from "@/shared/constants/elevation";
import { focusRingStyle } from "@/shared/constants/state-layer";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: IconName }[] = [
  { mode: "light", label: "Light", icon: "white-balance-sunny" },
  { mode: "dark", label: "Dark", icon: "weather-night" },
  { mode: "system", label: "System", icon: "monitor" },
];

// Web-only (rendered by web-top-bar.tsx). more-menu.tsx is a Modal anchored
// to an ellipsis trigger with plain label rows, so it can't host an avatar
// trigger or a theme selector; this is a small anchored popover in the same
// visual language (surface, Elevation 2, Radii.md).
const WebAccountMenu: React.FC = () => {
  const { colors, themeMode, setThemeMode } = useTheme();
  const user = useProfileStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const [open, setOpen] = useState(false);

  // DOM focus via refs: RNW host refs are the DOM elements and expose
  // .focus(). Order = Profile, Light, Dark, System, Sign out.
  const triggerRef = useRef<View | null>(null);
  const itemRefs = useRef<Array<View | null>>([]);
  const ITEM_COUNT = 5;

  const closeAndRestoreFocus = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    itemRefs.current[0]?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAndRestoreFocus();
        return;
      }
      if (e.key === "Tab") {
        setOpen(false);
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      const current = itemRefs.current
        .slice(0, ITEM_COUNT)
        .findIndex((el) => (el as unknown) === document.activeElement);
      let next: number;
      if (e.key === "Home") next = 0;
      else if (e.key === "End") next = ITEM_COUNT - 1;
      else if (e.key === "ArrowDown") next = current < 0 ? 0 : (current + 1) % ITEM_COUNT;
      else next = current < 0 ? ITEM_COUNT - 1 : (current - 1 + ITEM_COUNT) % ITEM_COUNT;
      itemRefs.current[next]?.focus();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const initials = (user.fullName || "?")
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const close = () => setOpen(false);

  // Same behaviour as (tabs)/account.tsx's Log Out (no confirmation there).
  const handleSignOut = async () => {
    close();
    await signOut();
    router.replace("/login");
  };

  const renderRow = (index: number, label: string, icon: IconName, onPress: () => void, danger = false) => {
    const fg = danger ? colors.error : colors.text;
    return (
      <Pressable
        ref={(el) => {
          itemRefs.current[index] = el;
        }}
        onPress={() => {
          closeAndRestoreFocus();
          onPress();
        }}
        accessibilityRole="menuitem"
        accessibilityLabel={label}
        style={({ focused }: PressableStateCallbackType & { focused?: boolean }) => [
          { borderRadius: Radii.sm, marginHorizontal: 6 },
          focusRingStyle(focused, colors.focusRing),
        ]}
      >
        {({ hovered, pressed }: { hovered?: boolean; pressed?: boolean }) => (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 36,
              paddingHorizontal: 10,
              borderRadius: Radii.sm,
              backgroundColor: pressed
                ? colors.backgroundSelected
                : hovered
                  ? colors.backgroundElement
                  : "transparent",
            }}
          >
            <MaterialCommunityIcons name={icon} size={18} color={fg} />
            <Text style={{ color: fg, fontSize: 13.5, fontWeight: "500", ...noSelectStyle }}>{label}</Text>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={{ position: "relative" }}>
      <Pressable
        ref={triggerRef}
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        hitSlop={4}
        style={({ focused }: PressableStateCallbackType & { focused?: boolean }) => [
          { borderRadius: Radii.full },
          focusRingStyle(focused, colors.focusRing),
        ]}
      >
        {({ hovered }: { hovered?: boolean }) => (
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: Radii.full,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: user.avatarColor || colors.primary,
              opacity: hovered ? 0.9 : 1,
            }}
          >
            <Text style={{ color: user.avatarColor ? "#FFFFFF" : colors.onPrimary, fontSize: 12, fontWeight: "700", ...noSelectStyle }}>{initials}</Text>
          </View>
        )}
      </Pressable>

      {open && (
        <>
          {/* Click-away layer; same fixed-backdrop pattern as the sidebar drawer. */}
          <Pressable
            onPress={close}
            accessibilityLabel="Close account menu"
            tabIndex={-1}
            style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 } as unknown as ViewStyle}
          />
          <View
            role="menu"
            aria-label="Account"
            style={[
              {
                position: "absolute",
                top: 44,
                right: 0,
                width: 248,
                zIndex: 51,
                paddingVertical: 6,
                borderRadius: Radii.md,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surfaceRaised,
              },
              Elevation[2],
            ]}
          >
            <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
              <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: "600" }} numberOfLines={1}>
                {user.fullName || "My Account"}
              </Text>
              {user.email ? (
                <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
                  {user.email}
                </Text>
              ) : null}
            </View>
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />

            {renderRow(0, "Profile", "account-outline", () => router.push("/profile/user-profile"))}

            <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 }}>
              <Text
                style={{
                  color: colors.textSecondary,
                  fontSize: 10,
                  fontWeight: "700",
                  letterSpacing: 1,
                  textTransform: "uppercase",
                  ...noSelectStyle,
                }}
              >
                Theme
              </Text>
            </View>
            <View
              role="group"
              aria-label="Theme"
              style={{ flexDirection: "row", gap: 4, marginHorizontal: 10, marginBottom: 6 }}
            >
              {THEME_OPTIONS.map((opt, optIndex) => {
                const selected = themeMode === opt.mode;
                return (
                  <Pressable
                    key={opt.mode}
                    ref={(el) => {
                      itemRefs.current[1 + optIndex] = el;
                    }}
                    onPress={() => setThemeMode(opt.mode)}
                    // RN's Role type omits "menuitemradio"; RNW forwards it to the DOM.
                    {...({ role: "menuitemradio" } as object)}
                    accessibilityLabel={opt.label}
                    aria-checked={selected}
                    style={({ focused }: PressableStateCallbackType & { focused?: boolean }) => [
                      { flex: 1, borderRadius: Radii.sm },
                      focusRingStyle(focused, colors.focusRing),
                    ]}
                  >
                    {({ hovered }: { hovered?: boolean }) => (
                      <View
                        style={{
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 2,
                          minHeight: 48,
                          borderRadius: Radii.sm,
                          borderWidth: 1,
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected
                            ? colors.primaryContainer
                            : hovered
                              ? colors.backgroundElement
                              : "transparent",
                        }}
                      >
                        <MaterialCommunityIcons
                          name={opt.icon}
                          size={16}
                          color={selected ? colors.onPrimaryContainer : colors.textSecondary}
                        />
                        <Text
                          style={{
                            color: selected ? colors.onPrimaryContainer : colors.textSecondary,
                            fontSize: 11.5,
                            fontWeight: selected ? "700" : "500",
                            ...noSelectStyle,
                          }}
                        >
                          {opt.label}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
            {renderRow(4, "Sign out", "logout", handleSignOut, true)}
          </View>
        </>
      )}
    </View>
  );
};

export default WebAccountMenu;
