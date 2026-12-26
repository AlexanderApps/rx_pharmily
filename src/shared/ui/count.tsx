import { View } from "react-native";
import { Text } from "./text";

/** How many are unread. Nothing at all for zero. */
export function Count({ value, label }: { value: number; label: string }) {
  if (value <= 0) return null;
  return (
    <View
      aria-label={`${value} ${label}`}
      accessible
      className="min-w-5 items-center self-center rounded-full bg-primary px-1.5 py-0.5"
    >
      <Text kind="small" tone="onPrimary" className="font-semibold tabular-nums">
        {value > 99 ? "99+" : value}
      </Text>
    </View>
  );
}
