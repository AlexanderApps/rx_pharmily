import { Pressable, View } from "react-native";
import { Count } from "./count";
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
  /** No box while it is on, for one on every card of a list. */
  isBare?: boolean;
  isFilled?: boolean;
  /** Solid blue, for sending what was just typed beside it. */
  isMain?: boolean;
  isDisabled?: boolean;
  /** Darker, for the back arrow. */
  isStrong?: boolean;
  /** For one that opens a panel. */
  isExpanded?: boolean;
  /** A red dot (new) or a number (unread) on its corner. */
  badge?: number | "dot";
  /** What the number counts. */
  badgeNote?: string;
}

export function IconButton({ icon, label, onPress, isOn, isBare = false, isFilled = false, isMain = false, isDisabled = false, isStrong, isExpanded, badge, badgeNote = "unread" }: IconButtonProps) {
  const { isRunning, press } = usePress(onPress);
  const box = isMain ? "bg-primary hover:bg-primaryHover active:bg-primaryPress" : isOn && !isBare ? "bg-tint" : isFilled ? "bg-sunken hover:bg-press active:bg-press" : "hover:bg-sunken active:bg-press";

  return (
    <Pressable
      role="button"
      aria-label={badge ? `${label}, ${badge === "dot" ? "new" : `${badge} ${badgeNote}`}` : label}
      aria-pressed={isOn}
      aria-expanded={isExpanded}
      accessibilityState={isOn === undefined ? undefined : { selected: isOn }}
      disabled={isDisabled || isRunning}
      onPress={press}
      className={`items-center justify-center ${isFilled || isMain ? "h-12 w-12 rounded-xl" : "h-11 w-11 rounded-full"} web:md:h-9 web:md:w-9 web:md:rounded-lg ${isDisabled ? (isMain ? "bg-sunken" : "") : box}`}
      {...webProps({ dataSet: { tip: label } })}
    >
      <Icon name={icon} size={22} tone={isDisabled ? "faint" : isMain ? "onPrimary" : isOn ? "onTint" : isStrong ? "text" : "quiet"} />
      {badge === "dot" ? (
        <View className="absolute right-2 top-2 h-2 w-2 rounded-full bg-redSolid web:md:right-1.5 web:md:top-1.5" />
      ) : badge ? (
        <View className="absolute -right-0.5 -top-0.5" aria-hidden>
          <Count value={badge} label={badgeNote} />
        </View>
      ) : null}
    </Pressable>
  );
}
