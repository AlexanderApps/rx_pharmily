import { Pressable, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { pressOnSpace } from "./web-props";

interface CheckboxProps {
  label: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  isDisabled?: boolean;
  /** A number at the right end, such as how many results a filter has. */
  count?: number;
}

/** The whole line can be tapped. */
export function Checkbox({ label, isChecked, onChange, isDisabled = false, count }: CheckboxProps) {
  const toggle = () => onChange(!isChecked);
  const box = isDisabled
    ? "border-line bg-sunken"
    : isChecked
      ? "border-primary bg-primary"
      : "border-faint bg-page web:md:bg-surface";
  return (
    <Pressable
      role="checkbox"
      aria-checked={isChecked}
      aria-label={label}
      disabled={isDisabled}
      onPress={toggle}
      className="min-h-12 flex-row items-center gap-2.5 rounded-md web:md:min-h-[34px]"
      {...pressOnSpace(toggle)}
    >
      <View
        className={`h-5 w-5 items-center justify-center rounded border web:md:h-[17px] web:md:w-[17px] web:md:rounded-[4px] ${box}`}
      >
        {isChecked ? <Icon name="check-bold" size={13} tone={isDisabled ? "faint" : "onPrimary"} /> : null}
      </View>
      <Text tone={isDisabled ? "faint" : "text"} className="flex-1 text-[16px] leading-[22px] web:md:text-body-pc">
        {label}
      </Text>
      {count === undefined ? null : (
        <Text kind="help" tone="faint" className="tabular-nums">
          {count}
        </Text>
      )}
    </Pressable>
  );
}
