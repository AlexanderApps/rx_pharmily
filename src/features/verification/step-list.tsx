import { View } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

const STEPS = [
  { title: "Add your documents", text: "A clear photo of each one." },
  { title: "An admin checks them", text: "1 to 2 business days." },
  { title: "You hear from us", text: "Then every section opens." },
] as const;
const NUMBERS = ["numeric-1-circle-outline", "numeric-2-circle-outline", "numeric-3-circle-outline"] as const;

/** `at` is the one they are at, from 0. */
export function StepList({ at }: { at: number }) {
  return (
    <View className="gap-3.5">
      {STEPS.map(({ title, text }, index) => (
        <View key={title} className="flex-row gap-2.5">
          <Icon
            name={index < at ? "check-circle-outline" : NUMBERS[index]}
            tone={index < at ? "green" : index === at ? "primary" : "faint"}
          />
          <View className="min-w-0 flex-1">
            <Text kind="strong">{title}</Text>
            <Text kind="help" tone="faint">
              {text}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
