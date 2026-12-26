import { View } from "react-native";
import { Checkbox } from "./checkbox";
import { Text } from "./text";

interface FilterGroupProps {
  /** "Region" */
  label: string;
  options: string[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
  countOf?: (option: string) => number;
}

/** Tick one or more. None ticked means all of them. */
export function FilterGroup({ label, options, chosen, onChange, countOf }: FilterGroupProps) {
  return (
    <View role="group" aria-label={label}>
      <Text kind="label" tone="quiet" className="pb-1 web:md:font-semibold">
        {label}
      </Text>
      {options.map((option) => (
        <Checkbox
          key={option}
          label={option}
          count={countOf?.(option)}
          isChecked={chosen.includes(option)}
          onChange={(isChecked) => onChange(isChecked ? [...chosen, option] : chosen.filter((one) => one !== option))}
        />
      ))}
    </View>
  );
}
