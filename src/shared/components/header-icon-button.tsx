import React from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@/shared/hooks/use-theme";
import { useDesktopWeb } from "@/shared/hooks/use-breakpoint";
import { focusRingStyle } from "@/shared/constants/state-layer";

type IconProps =
  | { icon: keyof typeof MaterialCommunityIcons.glyphMap; iconSet?: "material" }
  | { icon: keyof typeof Ionicons.glyphMap; iconSet: "ion" };

type HeaderIconButtonProps = IconProps & {
  label: string;
  onPress: () => void;
  color?: string;
  // The bare look used on phones, native and compact web.
  size?: number;
  className?: string;
  hitSlop?: number;
};

// An icon-only button in a page header. Phones show the bare icon; on full-screen
// web it gets the same box as PrintButton, so the buttons in the top bar match.
const HeaderIconButton: React.FC<HeaderIconButtonProps> = ({
  label,
  onPress,
  color,
  size = 20,
  className = "p-1.5",
  hitSlop,
  ...glyph
}) => {
  const { colors } = useTheme();
  const desktop = useDesktopWeb();
  const iconSize = desktop ? 18 : size;
  const iconColor = color ?? colors.text;
  const icon =
    glyph.iconSet === "ion" ? (
      <Ionicons name={glyph.icon} size={iconSize} color={iconColor} />
    ) : (
      <MaterialCommunityIcons name={glyph.icon} size={iconSize} color={iconColor} />
    );

  if (!desktop) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={hitSlop}
        className={className}
      >
        {icon}
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="hover:opacity-80">
      {({ focused }: { hovered?: boolean; pressed?: boolean; focused?: boolean }) => (
        <View
          className="w-[34px] h-[34px] rounded-[10px] items-center justify-center"
          style={[{ backgroundColor: colors.backgroundSecondary }, focusRingStyle(focused, colors.focusRing)]}
        >
          {icon}
        </View>
      )}
    </Pressable>
  );
};

export default HeaderIconButton;
