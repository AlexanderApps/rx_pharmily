import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { Radii } from "@/shared/constants/radii";
import { STATE_LAYER, focusRingStyle } from "@/shared/constants/state-layer";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
export type IconButtonTone = "default" | "primary" | "danger";

interface IconButtonProps {
  icon: IconName;
  /** Required: icon-only controls have no visible text for screen readers. */
  accessibilityLabel: string;
  onPress?: () => void;
  tone?: IconButtonTone;
  disabled?: boolean;
  /** Visible size, 32-40. The hit target is always at least 44x44. */
  size?: 32 | 36 | 40;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}

const MIN_HIT = 44;

const IconButton: React.FC<IconButtonProps> = ({
  icon,
  accessibilityLabel,
  onPress,
  tone = "default",
  disabled = false,
  size = 40,
  iconSize = 20,
  style,
}) => {
  const { colors } = useTheme();
  const fg =
    tone === "primary" ? colors.primary : tone === "danger" ? colors.error : colors.textSecondary;
  const slop = Math.max(0, Math.ceil((MIN_HIT - size) / 2));

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      hitSlop={{ top: slop, bottom: slop, left: slop, right: slop }}
    >
      {({ hovered, pressed, focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
        <View
          style={[
            {
              width: size,
              height: size,
              borderRadius: Radii.sm,
              alignItems: "center",
              justifyContent: "center",
              opacity: disabled ? 0.4 : 1,
            },
            focusRingStyle(focused, colors.focusRing),
            style,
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
              borderRadius: Radii.sm,
              backgroundColor: fg,
              opacity: disabled ? 0 : pressed ? STATE_LAYER.pressed : hovered ? STATE_LAYER.hover : 0,
            }}
          />
          <MaterialCommunityIcons name={icon} size={iconSize} color={fg} />
        </View>
      )}
    </Pressable>
  );
};

export default IconButton;
