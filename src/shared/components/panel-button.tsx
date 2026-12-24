import React from "react";
import { Pressable, Text, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { Radii } from "@/shared/constants/radii";
import { Typography } from "@/shared/constants/typography";
import { STATE_LAYER, focusRingStyle } from "@/shared/constants/state-layer";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

interface PanelButtonProps {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** "primary" is filled; "secondary" is outlined. Default "primary". */
  variant?: "primary" | "secondary";
}

/** Full-width button for the footer of a side panel. */
const PanelButton: React.FC<PanelButtonProps> = ({ label, onPress, icon, variant = "primary" }) => {
  const { colors } = useTheme();
  const primary = variant === "primary";
  const fg = primary ? colors.onPrimary : colors.text;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      {({ hovered, pressed, focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
        <View
          style={[
            {
              height: 40,
              borderRadius: Radii.sm,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              backgroundColor: primary ? colors.primary : "transparent",
              borderWidth: primary ? 0 : 1,
              borderColor: colors.border,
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
              backgroundColor: fg,
              opacity: pressed ? STATE_LAYER.pressed : hovered ? STATE_LAYER.hover : 0,
            }}
          />
          {icon ? <MaterialCommunityIcons name={icon} size={18} color={fg} /> : null}
          <Text style={{ ...Typography.body, fontWeight: "600", color: fg }}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
};

export default PanelButton;
