import { Pressable, View } from "react-native";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

interface RadioListProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one from a few short words, among the filters. */
export function RadioList<T extends string>({ label, options, value, onChange }: RadioListProps<T>) {
  const item = useArrowKeys(
    options.map((option) => option.value),
    value,
    onChange,
  );
  return (
    <View role="radiogroup" aria-label={label}>
      <Text kind="label" tone="quiet" className="pb-1 web:md:font-semibold">
        {label}
      </Text>
      {options.map((option, index) => {
        const isChosen = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="radio"
            aria-checked={isChosen}
            onPress={() => onChange(option.value)}
            className="min-h-12 flex-row items-center gap-2.5 rounded-md web:md:min-h-[34px]"
            {...item(index)}
          >
            <View
              className={`h-5 w-5 items-center justify-center rounded-full border web:md:h-[17px] web:md:w-[17px] ${isChosen ? "border-primary" : "border-faint"}`}
            >
              {isChosen ? <View className="h-2.5 w-2.5 rounded-full bg-primary web:md:h-2 web:md:w-2" /> : null}
            </View>
            <Text
              kind="bare"
              className={`flex-1 text-[16px] leading-[22px] web:md:text-body-pc ${isChosen ? "font-semibold" : ""}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
