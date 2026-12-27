import { View } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

const MARKS = {
  done: { icon: "check-circle", tone: "green", word: "Done" },
  now: { icon: "circle-slice-8", tone: "amber", word: "Now" },
  later: { icon: "circle-outline", tone: "faint", word: "Later" },
} as const;

export interface Step {
  label: string;
  note: string;
  state: keyof typeof MARKS;
}

/** What has happened to an ad and what still comes. */
export function NextSteps({ steps }: { steps: Step[] }) {
  return (
    <View className="gap-3">
      {steps.map(({ label, note, state }) => {
        const { icon, tone, word } = MARKS[state];
        return (
          <View key={label} accessible aria-label={`${word}: ${label}. ${note}`} className="flex-row gap-2.5">
            <Icon name={icon} size={18} tone={tone} />
            <View className="min-w-0 flex-1">
              <Text kind="strong" tone={state === "later" ? "quiet" : "text"} className="web:md:text-label">
                {label}
              </Text>
              <Text kind="help" tone="faint">
                {note}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
