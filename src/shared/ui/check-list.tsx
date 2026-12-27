import { View } from "react-native";
import { FormSection } from "@/shared/layout/form-page";
import { Icon } from "./icon";
import { Text } from "./text";

const MARKS = {
  done: { icon: "check-circle-outline", tone: "green", word: "Done" },
  missing: { icon: "circle-outline", tone: "faint", word: "Still to do" },
  note: { icon: "alert-circle-outline", tone: "amber", word: "Look again" },
} as const;

interface CheckListProps {
  title: string;
  checks: { label: string; state: keyof typeof MARKS }[];
  /** What happens next. */
  note: string;
}

/** Beside a form: what is ready, what isn't, and what is worth a second look. */
export function CheckList({ title, checks, note }: CheckListProps) {
  return (
    <FormSection title={title}>
      <View>
        {checks.map(({ label, state }) => {
          const { icon, tone, word } = MARKS[state];
          return (
            <View
              key={label}
              accessible
              aria-label={`${word}: ${label}`}
              className="min-h-[34px] flex-row items-center gap-2 border-b border-line py-1.5"
            >
              <Icon name={icon} size={18} tone={tone} />
              <Text tone={state === "missing" ? "quiet" : "text"} className="shrink web:md:text-label">
                {label}
              </Text>
            </View>
          );
        })}
      </View>
      <Text kind="help" tone="faint">
        {note}
      </Text>
    </FormSection>
  );
}
