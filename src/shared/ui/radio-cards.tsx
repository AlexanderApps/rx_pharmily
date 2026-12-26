import { Pressable, View } from "react-native";
import { Text } from "./text";
import { useArrowKeys } from "./use-arrow-keys";

interface RadioCardsProps<T extends string> {
  label: string;
  options: { value: T; label: string; help?: string; end?: string }[];
  /** Null while nothing is chosen. */
  value: T | null;
  onChange: (value: T) => void;
  /** Side by side on a PC. Phones always stack them. */
  isRow?: boolean;
}

/** Pick one, when each choice needs a line of help. */
export function RadioCards<T extends string>({ label, options, value, onChange, isRow = false }: RadioCardsProps<T>) {
  const item = useArrowKeys(
    options.map((option) => option.value),
    value,
    onChange,
  );
  return (
    <View role="radiogroup" aria-label={label} className={`gap-2.5 ${isRow ? "web:md:flex-row" : ""}`}>
      {options.map((option, index) => {
        const isChosen = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="radio"
            aria-checked={isChosen}
            aria-label={[option.label, option.help, option.end].filter(Boolean).join(". ")}
            onPress={() => onChange(option.value)}
            className={`min-h-12 flex-row gap-2.5 rounded-xl border p-3 web:md:rounded-lg ${isRow ? "web:md:flex-1" : ""} ${isChosen ? "border-primary bg-tint" : "border-line hover:bg-sunken active:bg-sunken"}`}
            {...item(index)}
          >
            <View
              className={`mt-0.5 h-[18px] w-[18px] items-center justify-center rounded-full border ${isChosen ? "border-primary" : "border-faint"}`}
            >
              {isChosen ? <View className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
            </View>
            <View className="min-w-0 flex-1">
              <Text kind="strong" tone={isChosen ? "onTint" : "text"}>
                {option.label}
              </Text>
              {option.help ? (
                <Text kind="help" tone="quiet">
                  {option.help}
                </Text>
              ) : null}
            </View>
            {option.end ? (
              <Text kind="strong" className="tabular-nums">
                {option.end}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
