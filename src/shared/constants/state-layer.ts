import { Platform, type ViewStyle } from "react-native";

/** State-layer opacities from docs/DESIGN_DIRECTION.md (hover ~6%, pressed ~10%). */
export const STATE_LAYER = { hover: 0.06, pressed: 0.1 } as const;

/**
 * Web-only keyboard focus ring (2px, 2px offset). Native returns null.
 * react-native-web accepts these outline* style props; they are not in
 * React Native's ViewStyle, hence the cast.
 */
export function focusRingStyle(focused: boolean | undefined, color: string): ViewStyle | null {
  if (Platform.OS !== "web" || !focused) return null;
  return {
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineOffset: 2,
    outlineColor: color,
  } as ViewStyle;
}
