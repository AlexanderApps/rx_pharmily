import { View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";

export function Verified({ label = "Verified facility" }: { label?: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon name="shield-check-outline" size={18} tone="green" />
      <Text kind="strong" tone="green">
        {label}
      </Text>
    </View>
  );
}
