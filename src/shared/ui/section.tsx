import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./text";

/** A part of a record's page with its own heading. `action` stands at the end of the heading's line. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View className="gap-2">
      <View className="min-h-8 flex-row items-center gap-2">
        <Text kind="strong" role="heading" aria-level={3} className="mr-auto shrink">
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}
