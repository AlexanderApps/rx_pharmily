import { View } from "react-native";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export interface FactProps {
  icon: IconName;
  label: string;
  /** Closing or expiring soon. */
  isSoon?: boolean;
}

/** A small icon and a few words: "12 items", "Tomorrow". */
export function Fact({ icon, label, isSoon = false }: FactProps) {
  const tone = isSoon ? "amber" : "quiet";
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon name={icon} size={16} tone={tone} />
      <Text kind="help" tone={tone} className="font-medium">
        {label}
      </Text>
    </View>
  );
}

export function Facts({ facts }: { facts: FactProps[] }) {
  return (
    <View className="flex-row flex-wrap items-center gap-x-3.5 gap-y-1">
      {facts.map((fact) => (
        <Fact key={`${fact.icon} ${fact.label}`} {...fact} />
      ))}
    </View>
  );
}
