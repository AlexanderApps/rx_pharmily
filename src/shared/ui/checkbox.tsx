import { Pressable, View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { pressOnSpace } from "./web-props";

/** "mixed" is for a box that stands for several, when only some are ticked. */
type Checked = boolean | "mixed";

function Box({ isChecked, isDisabled = false }: { isChecked: Checked; isDisabled?: boolean }) {
  const look = isDisabled
    ? "border-line bg-sunken"
    : isChecked
      ? "border-primary bg-primary"
      : "border-faint bg-page web:md:bg-surface";
  return (
    <View
      className={`h-5 w-5 items-center justify-center rounded border web:md:h-[17px] web:md:w-[17px] web:md:rounded-[4px] ${look}`}
    >
      {isChecked ? (
        <Icon name={isChecked === "mixed" ? "minus-thick" : "check-bold"} size={13} tone={isDisabled ? "faint" : "onPrimary"} />
      ) : null}
    </View>
  );
}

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
      <Box isChecked={isChecked} isDisabled={isDisabled} />
      <Text kind="bare" tone={isDisabled ? "faint" : "text"} className="flex-1 text-[16px] leading-[22px] web:md:text-body-pc">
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

/** Only the box, for a table row. The label is still read out. */
export function TickBox({ label, isChecked, onChange }: { label: string; isChecked: Checked; onChange: () => void }) {
  return (
    <Pressable
      role="checkbox"
      aria-checked={isChecked}
      aria-label={label}
      onPress={onChange}
      hitSlop={10}
      className="rounded"
      {...pressOnSpace(onChange)}
    >
      <Box isChecked={isChecked} />
    </Pressable>
  );
}

/** One in a row of them, with the box and the words in a frame. */
export function TickChip({ label, isChecked, onChange }: Pick<CheckboxProps, "label" | "isChecked" | "onChange">) {
  const toggle = () => onChange(!isChecked);
  return (
    <Pressable
      role="checkbox"
      aria-checked={isChecked}
      aria-label={label}
      onPress={toggle}
      className={`min-h-9 flex-row items-center gap-2 rounded-lg border px-3 ${isChecked ? "border-primary bg-tint" : "border-strong bg-surface hover:bg-sunken"}`}
      {...pressOnSpace(toggle)}
    >
      <Box isChecked={isChecked} />
      <Text kind="label" tone={isChecked ? "onTint" : "quiet"} numberOfLines={1} className="max-w-[220px]">
        {label}
      </Text>
    </Pressable>
  );
}
