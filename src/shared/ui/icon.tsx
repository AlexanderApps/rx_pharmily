import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ComponentProps } from "react";
import type { ColorName } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/use-theme";

export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

interface IconProps {
  name: IconName;
  size?: number;
  tone?: ColorName;
}

/** Decoration only. Screen readers skip it, so what it means must also be in words. */
export function Icon({ name, size = 20, tone = "quiet" }: IconProps) {
  const { colors } = useTheme();
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={colors[tone]}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    />
  );
}
