import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { answerQuestion } from "./api";

/** What someone writes to one question. The button is apart: on a phone it stays at the bottom. */
export function useAnswer(questionId: string, onAnswered: () => void): { fields: ReactNode; button: ReactNode } {
  const { fullName } = useMe();
  const none = { questionId, id: "", name: fullName, text: "", isAsked: false };
  const [typed, setTyped] = useState(none);
  const { id, name, text, isAsked } = typed.questionId === questionId ? typed : none;
  // The id is the same for every try at one answer, so that it can't arrive twice.
  const change = (part: Partial<typeof none>) => setTyped({ questionId, id: id || newId(), name, text, isAsked, ...part });

  const send = async () => {
    change({ isAsked: true });
    if (!name.trim() || !text.trim()) return;
    try {
      await answerQuestion(id, questionId, name, text);
    } catch (error) {
      const { message, detail } = toAppError(error);
      // There can be one answer, and someone else was first.
      toast.error(detail.includes("question_id") ? "Someone answered this already." : `Not sent. ${message}`);
      return;
    }
    toast.success("The answer is sent");
    onAnswered();
  };
  return {
    fields: (
      <View className="gap-4">
        <TextField
          label="Your name, as they see it"
          value={name}
          onChange={(value) => change({ name: value })}
          maxLength={80}
          error={isAsked && !name.trim() ? "Type your name." : undefined}
        />
        <TextField
          label="Your answer"
          value={text}
          onChange={(value) => change({ text: value })}
          isLong
          maxLength={2000}
          error={isAsked && !text.trim() ? "Type your answer." : undefined}
        />
        <Text kind="help" tone="faint">
          They also read that this is general advice, and to call 112 in an emergency.
        </Text>
      </View>
    ),
    button: <Button label="Send answer" busyLabel="Sending" isWide="phone" onPress={send} />,
  };
}
