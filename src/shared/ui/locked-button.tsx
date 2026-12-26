import { View } from "react-native";
import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

interface LockedButtonProps {
  label: string;
  /** Who can, or what is missing: "Only a facility admin can award". */
  reason: string;
  isWide?: boolean;
}

/** A button that can't be used yet, and why. The reason is above it on phones and beside it on a PC. */
export function LockedButton({ label, reason, isWide = false }: LockedButtonProps) {
  return (
    <View className={`gap-2.5 web:md:flex-row-reverse web:md:items-center web:md:justify-end ${isWide ? "flex-1" : ""}`}>
      <View className="shrink flex-row items-center gap-1.5">
        <Icon name="lock-outline" size={16} />
        <Text kind="help" tone="quiet" className="shrink">
          {reason}
        </Text>
      </View>
      <Button label={label} isDisabled />
    </View>
  );
}
