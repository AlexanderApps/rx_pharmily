import { Pressable, View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";
import { pressOnSpace } from "./web-props";

interface SwitchRowProps {
  label: string;
  help?: string;
  icon?: IconName;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  isDisabled?: boolean;
}

/** A setting that applies straight away, with no Save button. */
export function SwitchRow({ label, help, icon, isOn, onChange, isDisabled = false }: SwitchRowProps) {
  const toggle = () => onChange(!isOn);
  return (
    <Pressable
      role="switch"
      aria-checked={isOn}
      aria-label={help ? `${label}. ${help}` : label}
      disabled={isDisabled}
      onPress={toggle}
      className={`min-h-12 flex-row items-center rounded-md ${icon ? "min-h-[52px] gap-3 px-3.5 py-2" : "gap-4 py-3"}`}
      {...pressOnSpace(toggle)}
    >
      {icon ? <Icon name={icon} size={22} /> : null}
      <View className="min-w-0 flex-1">
        <Text kind="bare" tone={isDisabled ? "faint" : "text"} className="text-[16px] font-medium leading-5 web:md:text-body-pc">
          {label}
        </Text>
        {help ? (
          <Text kind="help" tone="faint">
            {help}
          </Text>
        ) : null}
      </View>
      <View className={`h-[26px] w-11 justify-center rounded-full px-[3px] ${isDisabled ? "bg-strong" : isOn ? "bg-primary" : "bg-faint"}`}>
        <View
          className={`h-5 w-5 rounded-full web:transition-transform web:duration-150 ${isOn ? "translate-x-[18px] bg-onPrimary" : "bg-white"}`}
        />
      </View>
    </Pressable>
  );
}
