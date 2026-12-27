import { Pressable, View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

interface ChoiceRowProps<T> {
  label: string;
  /** A dangerous one turns red instead of blue. */
  options: { value: T; label: string; icon?: IconName; isDanger?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  /** Rounder and lower, for short words such as "1 day". */
  isSmall?: boolean;
  /** As wide as their words on a phone, and on a second line when they don't fit. "always" does it on a PC too. */
  isFitted?: boolean | "always";
}

/** Pick one of a few short words that share one line. */
export function ChoiceRow<T extends string | number | null>({ label, options, value, onChange, isSmall = false, isFitted = false }: ChoiceRowProps<T>) {
  const values = options.map((option) => option.value);
  const item = useArrowKeys(values, value, onChange);
  const isWrapped = isFitted === "always";
  const shape = isSmall ? "min-h-10 rounded-full web:md:min-h-8" : "min-h-11 rounded-xl web:md:min-h-[38px] web:md:rounded-lg";
  return (
    <View role="radiogroup" aria-label={label} className={`flex-row ${isWrapped ? "flex-wrap" : isFitted ? "flex-wrap web:md:flex-nowrap" : ""} ${isSmall ? "gap-1.5" : "gap-2"}`}>
      {options.map((option, index) => {
        const isChosen = option.value === value;
        const ink = !isChosen ? "quiet" : option.isDanger ? "red" : "onTint";
        const look = !isChosen
          ? "border-strong hover:bg-sunken active:bg-sunken"
          : option.isDanger
            ? "border-red bg-redTint"
            : "border-primary bg-tint";
        return (
          <Pressable
            key={option.label}
            role="radio"
            aria-checked={isChosen}
            aria-label={option.label}
            onPress={() => onChange(option.value)}
            className={`flex-row items-center justify-center gap-1.5 border ${isWrapped ? "px-3" : isFitted ? "px-3 web:md:flex-1 web:md:px-1" : "flex-1 px-1"} ${shape} ${look}`}
            {...item(index)}
          >
            {option.icon ? <Icon name={option.icon} size={18} tone={ink} /> : null}
            <Text kind="label" tone={ink} numberOfLines={1} className={isChosen || !isSmall ? "font-semibold" : ""}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
