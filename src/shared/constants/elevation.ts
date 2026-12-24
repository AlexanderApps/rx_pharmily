import { Platform, type ViewStyle } from "react-native";

/**
 * Elevation levels 0-3 (docs/DESIGN_DIRECTION.md): 0 border only, 1 mobile
 * cards, 2 menus, 3 dialogs. Dark mode should lean on surface steps and
 * borders rather than shadows.
 *
 * Platform.OS is a static value, safe during SSR (it is "web" in Node when
 * rendered through react-native-web).
 */
const webShadows = [
  "none",
  "0 1px 2px rgba(16, 24, 40, 0.08)",
  "0 4px 12px rgba(16, 24, 40, 0.12)",
  "0 12px 32px rgba(16, 24, 40, 0.18)",
] as const;

const nativeShadows: readonly ViewStyle[] = [
  {},
  {
    shadowColor: "#101828",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  {
    shadowColor: "#101828",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  {
    shadowColor: "#101828",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 32,
    elevation: 8,
  },
];

export type ElevationLevel = 0 | 1 | 2 | 3;

export function getElevation(level: ElevationLevel): ViewStyle {
  if (Platform.OS === "web") {
    // boxShadow is supported by react-native-web / RN 0.85 style types.
    return { boxShadow: webShadows[level] } as ViewStyle;
  }
  return nativeShadows[level];
}

export const Elevation = {
  0: getElevation(0),
  1: getElevation(1),
  2: getElevation(2),
  3: getElevation(3),
} as const;
