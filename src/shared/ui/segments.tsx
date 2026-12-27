import { Pressable, View } from "react-native";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

interface SegmentsProps<T extends string> {
  /** What it sets, for screen readers: "Places ads". */
  label: string;
  options: { value: T; label: string; isRed?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}

/** A switch with more than two positions, at the end of a row. */
export function Segments<T extends string>({ label, options, value, onChange }: SegmentsProps<T>) {
  const item = useArrowKeys(
    options.map((option) => option.value),
    value,
    onChange,
  );
  return (
    <View role="radiogroup" aria-label={label} className="flex-row overflow-hidden rounded-xl border border-strong web:md:rounded-lg">
      {options.map((option, index) => {
        const isChosen = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="radio"
            aria-checked={isChosen}
            onPress={() => onChange(option.value)}
            className={`min-h-10 items-center justify-center px-3 web:md:min-h-[30px] web:md:px-2.5 ${index ? "border-l border-strong" : ""} ${isChosen ? (option.isRed ? "bg-redTint" : "bg-tint") : "hover:bg-sunken active:bg-sunken"}`}
            {...item(index)}
          >
            <Text kind="help" tone={isChosen ? (option.isRed ? "red" : "onTint") : "quiet"} className={isChosen ? "font-semibold" : ""}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
