import { Pressable, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

const SCORES = [1, 2, 3, 4, 5] as const;

/** "4.8 from 12 people". Words when nobody has rated yet. */
export function Stars({ value, count }: { value: number; count: number }) {
  if (!count) return <Text tone="faint">No ratings yet</Text>;
  const from = `from ${count} ${count === 1 ? "person" : "people"}`;
  return (
    <View accessible aria-label={`${value.toFixed(1)} of 5 stars, ${from}`} className="flex-row items-center gap-2">
      <View className="flex-row">
        {SCORES.map((score) => (
          <Icon key={score} name={value >= score - 0.25 ? "star" : value >= score - 0.75 ? "star-half-full" : "star-outline"} size={18} tone="amber" />
        ))}
      </View>
      <Text className="font-semibold tabular-nums">{value.toFixed(1)}</Text>
      <Text tone="faint">{from}</Text>
    </View>
  );
}

/** Pick one to five. */
export function StarsField({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number) => void }) {
  const item = useArrowKeys<number>(SCORES, value, onChange);
  return (
    <View role="radiogroup" aria-label={label} className="flex-row justify-center gap-1">
      {SCORES.map((score, index) => (
        <Pressable
          key={score}
          role="radio"
          aria-checked={score === value}
          aria-label={score === 1 ? "1 star" : `${score} stars`}
          onPress={() => onChange(score)}
          className="h-12 w-12 items-center justify-center rounded-lg hover:bg-sunken active:bg-press"
          {...item(index)}
        >
          <Icon name={score <= (value ?? 0) ? "star" : "star-outline"} size={34} tone={score <= (value ?? 0) ? "amber" : "faint"} />
        </Pressable>
      ))}
    </View>
  );
}
