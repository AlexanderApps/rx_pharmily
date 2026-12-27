import { View } from "react-native";
import { Avatar } from "@/shared/ui/avatar";
import { Card } from "@/shared/ui/card";
import { Text } from "@/shared/ui/text";
import { whenInText } from "@/shared/utils/format-date";
import type { Answer } from "./api";

/** What a pharmacist wrote back. */
export function AnswerCard({ answer: { name, text, createdAt } }: { answer: Answer }) {
  return (
    <Card className="gap-2 p-4">
      <View className="flex-row items-center gap-2.5">
        <Avatar name={name} />
        <View className="min-w-0 flex-1">
          <Text kind="strong">{name}</Text>
          <Text kind="help" tone="faint">
            Pharmacist · {whenInText(createdAt)}
          </Text>
        </View>
      </View>
      <Text tone="quiet" selectable>
        {text}
      </Text>
    </Card>
  );
}
