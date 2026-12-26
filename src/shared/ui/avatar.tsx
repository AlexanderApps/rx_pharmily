import { Image } from "expo-image";
import { View } from "react-native";
import { Text } from "./text";

const SIZES = { 28: "text-[11px]", 36: "text-[13px]", 44: "text-[15px]", 64: "text-[22px]" } as const;

interface AvatarProps {
  name: string;
  /** From the person's or facility's profile. White has to be readable on it. */
  color?: string | null;
  imageUrl?: string | null;
  size?: keyof typeof SIZES;
}

/** "Ama Boateng" to "AB", "Ridgeview Pharmacy Ltd" to "RP". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((part) => Array.from(part)[0].toUpperCase())
    .join("");
}

/** Decoration: the name is always written beside it. */
export function Avatar({ name, color, imageUrl, size = 36 }: AvatarProps) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View
      aria-hidden
      style={[box, color ? { backgroundColor: color } : null]}
      className={`items-center justify-center overflow-hidden ${color ? "" : "bg-faint"}`}
    >
      {imageUrl ? (
        <Image source={imageUrl} style={box} contentFit="cover" transition={120} />
      ) : (
        <Text
          kind="bare"
          allowFontScaling={false}
          className={`font-semibold ${color ? "!text-white" : "!text-page"} ${SIZES[size]}`}
        >
          {initials(name)}
        </Text>
      )}
    </View>
  );
}
