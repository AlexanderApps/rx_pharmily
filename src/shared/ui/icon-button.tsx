import { Pressable } from "react-native";
import { Icon, type IconName } from "./icon";
import { usePress, type PressAction } from "./use-press";
import { webProps } from "./web-props";

interface IconButtonProps {
  icon: IconName;
  /** Read out by screen readers, and shown under the button on a PC. */
  label: string;
  onPress?: PressAction;
  /** For a button that stays on, such as a bookmark. Leave out for the rest. */
  isOn?: boolean;
  isFilled?: boolean;
  isDisabled?: boolean;
}

export function IconButton({ icon, label, onPress, isOn, isFilled = false, isDisabled = false }: IconButtonProps) {
  const { isRunning, press } = usePress(onPress);
  const box = isOn ? "bg-tint" : isFilled ? "bg-sunken hover:bg-press active:bg-press" : "hover:bg-sunken active:bg-press";

  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-pressed={isOn}
      accessibilityState={isOn === undefined ? undefined : { selected: isOn }}
      disabled={isDisabled || isRunning}
      onPress={press}
      className={`h-11 w-11 items-center justify-center rounded-full web:md:h-9 web:md:w-9 web:md:rounded-lg ${isDisabled ? "" : box}`}
      {...webProps({ dataSet: { tip: label } })}
    >
      <Icon name={icon} size={22} tone={isDisabled ? "faint" : isOn ? "onTint" : "quiet"} />
    </Pressable>
  );
}
