import React from "react";
import { Pressable, View, Text } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { Radii } from "@/shared/constants/radii";
import { STATE_LAYER, focusRingStyle } from "@/shared/constants/state-layer";

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
}

// 32px visible height, 44px hit target via vertical hitSlop. Layout uses
// style objects only (no NativeWind gap-* inside content containers).
const Chip: React.FC<ChipProps> = ({ label, selected = false, onPress, disabled = false }) => {
  const { colors } = useTheme();
  const fg = selected ? colors.onPrimaryContainer : colors.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      aria-pressed={selected}
      aria-disabled={disabled}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
    >
      {({ hovered, pressed, focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
        <View
          style={[
            {
              height: 32,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              borderRadius: Radii.sm,
              borderWidth: 1,
              borderColor: selected ? colors.primaryContainer : colors.borderStrong,
              backgroundColor: selected ? colors.primaryContainer : "transparent",
              opacity: disabled ? 0.4 : 1,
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
              borderRadius: Radii.sm,
              backgroundColor: fg,
              opacity: disabled ? 0 : pressed ? STATE_LAYER.pressed : hovered ? STATE_LAYER.hover : 0,
            }}
          />
          {selected ? (
            <MaterialCommunityIcons name="check" size={16} color={fg} style={{ marginRight: 6 }} />
          ) : null}
          <Text style={{ color: fg, fontSize: 13, fontWeight: "600" }} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
};

export default Chip;
