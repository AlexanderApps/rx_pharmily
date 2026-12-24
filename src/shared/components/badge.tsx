import React from "react";
import { View, Text } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { Radii } from "@/shared/constants/radii";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
export type BadgeTone = "success" | "warning" | "error" | "info" | "neutral";
export type BadgeSize = "sm" | "md";

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  size?: BadgeSize;
  icon?: IconName;
  count?: number;
}

const Badge: React.FC<BadgeProps> = ({ label, tone = "neutral", size = "md", icon, count }) => {
  const { colors } = useTheme();

  const palette = {
    success: { bg: colors.successContainer, fg: colors.onSuccessContainer },
    warning: { bg: colors.warningContainer, fg: colors.onWarningContainer },
    error: { bg: colors.errorContainer, fg: colors.onErrorContainer },
    info: { bg: colors.infoContainer, fg: colors.onPrimaryContainer },
    neutral: { bg: colors.surfaceSunken, fg: colors.textSecondary },
  }[tone];

  const small = size === "sm";
  const fontSize = small ? 11 : 12;

  return (
    <View
      accessible
      accessibilityLabel={count !== undefined ? `${label}, ${count}` : label}
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: 4,
        minHeight: small ? 20 : 24,
        paddingHorizontal: small ? 6 : 8,
        borderRadius: Radii.xs,
        backgroundColor: palette.bg,
      }}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={small ? 12 : 14} color={palette.fg} /> : null}
      <Text style={{ color: palette.fg, fontSize, fontWeight: "600" }} numberOfLines={1}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text style={{ color: palette.fg, fontSize, fontWeight: "700" }}>{count}</Text>
      ) : null}
    </View>
  );
};

export default Badge;
