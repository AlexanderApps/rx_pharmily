import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { Text } from "@/shared/ui/text";

interface QueueFootProps {
  isDone: boolean;
  /** "See decided", "See answered" */
  seeDone: string;
  onChange: () => void;
}

/** Under a list of what waits: the way to what was dealt with, and back. */
export function QueueFoot({ isDone, seeDone, onChange }: QueueFootProps) {
  return (
    <View className="flex-row items-center gap-3 border-t border-line px-4 py-2.5">
      <Text kind="help" tone="faint" className="min-w-0 flex-1">
        {isDone ? "The latest first." : "After each decision, the next one opens."}
      </Text>
      <Button kind="link" label={isDone ? "See what waits" : seeDone} onPress={onChange} />
    </View>
  );
}
