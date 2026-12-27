import { Pressable, View } from "react-native";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

interface ChipChoiceProps<T extends string> {
  /** A question: "For how long?" */
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one of a few very short words in a form. */
export function ChipChoice<T extends string>({ label, options, value, onChange }: ChipChoiceProps<T>) {
  const item = useArrowKeys(
    options.map((option) => option.value),
    value,
    onChange,
  );
  return (
    <View className="gap-1.5">
      <Text kind="label" tone="quiet">
        {label}
      </Text>
      <View role="radiogroup" aria-label={label} className="flex-row flex-wrap gap-2">
        {options.map((option, index) => {
          const isChosen = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={isChosen}
              onPress={() => onChange(option.value)}
              className={`min-h-10 grow items-center justify-center rounded-full border px-3 web:md:min-h-8 ${isChosen ? "border-primary bg-tint" : "border-strong hover:bg-sunken active:bg-sunken"}`}
              {...item(index)}
            >
              <Text kind="label" tone={isChosen ? "onTint" : "quiet"} className={isChosen ? "font-semibold" : ""}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
