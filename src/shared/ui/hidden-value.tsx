import { useState } from "react";
import { Pressable } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";

/** Something private in a list of facts. It only shows to someone who asks for it. */
export function HiddenValue({ label, value }: { label: string; value: string }) {
  const [isShown, setIsShown] = useState(false);
  const words = isShown ? value : "Hidden";
  return (
    <Pressable
      role="button"
      aria-label={isShown ? `${label}: ${value}. Hide it` : `Show the ${label.toLowerCase()}`}
      onPress={() => setIsShown(!isShown)}
      hitSlop={8}
      className="shrink flex-row items-center gap-1.5 rounded-md hover:opacity-80 active:opacity-70"
    >
      <Text numberOfLines={1} className="shrink font-semibold tabular-nums web:md:text-label">
        {words}
      </Text>
      <Icon name={isShown ? "eye-off-outline" : "eye-outline"} size={18} />
    </Pressable>
  );
}
