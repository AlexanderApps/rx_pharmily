import { Pressable, View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

interface ChoiceRowProps<T> {
  label: string;
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  /** Rounder and lower, for short words such as "1 day". */
  isSmall?: boolean;
}

/** Pick one of a few short words that share one line. */
export function ChoiceRow<T extends string | number | null>({ label, options, value, onChange, isSmall = false }: ChoiceRowProps<T>) {
  const values = options.map((option) => option.value);
  const item = useArrowKeys(values, value, onChange);
  const shape = isSmall ? "min-h-10 rounded-full web:md:min-h-8" : "min-h-11 rounded-xl web:md:min-h-[38px] web:md:rounded-lg";
  return (
    <View role="radiogroup" aria-label={label} className={`flex-row ${isSmall ? "gap-1.5" : "gap-2"}`}>
      {options.map((option, index) => {
        const isChosen = option.value === value;
        return (
          <Pressable
            key={option.label}
            role="radio"
            aria-checked={isChosen}
            aria-label={option.label}
            onPress={() => onChange(option.value)}
            className={`flex-1 flex-row items-center justify-center gap-1.5 border px-1 ${shape} ${isChosen ? "border-primary bg-tint" : "border-strong hover:bg-sunken active:bg-sunken"}`}
            {...item(index)}
          >
            {option.icon ? <Icon name={option.icon} size={18} tone={isChosen ? "onTint" : "quiet"} /> : null}
            <Text kind="label" tone={isChosen ? "onTint" : "quiet"} numberOfLines={1} className={isChosen || !isSmall ? "font-semibold" : ""}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
