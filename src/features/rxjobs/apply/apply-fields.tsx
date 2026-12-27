import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { useCoverLetters } from "@/features/cover-letters/api";
import { professionName } from "@/features/profile/words";
import { confirm } from "@/shared/hooks/use-confirm";
import { Avatar } from "@/shared/ui/avatar";
import { Card } from "@/shared/ui/card";
import { SelectField } from "@/shared/ui/select-field";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import type { ApplyForm } from "./use-apply";

/** Who applies and what they write. The same beside the job on a PC and on the phone's page. */
export function ApplyFields({ form }: { form: ApplyForm }) {
  const me = useMe();
  const { data: letters = [] } = useCoverLetters();
  const [letterId, setLetterId] = useState<string | null>(null);

  const start = async (id: string) => {
    const letter = letters.find((one) => one.id === id);
    if (!letter) return;
    const isOwnText = !!form.note.trim() && !letters.some((one) => one.body.trim() === form.note.trim());
    if (
      isOwnText &&
      !(await confirm({
        title: "Replace what you wrote?",
        message: `“${letter.title}” takes its place.`,
        confirmLabel: "Replace it",
        cancelLabel: "Keep mine",
      }))
    ) {
      return;
    }
    setLetterId(id);
    form.setNote(letter.body);
  };

  return (
    <View className="gap-3.5">
      <Card className="flex-row items-center gap-3 p-3.5 web:md:p-3">
        <Avatar name={me.fullName} color={me.color} imageUrl={me.imageUrl} size={44} />
        <View className="min-w-0 flex-1">
          <Text kind="strong">{me.fullName}</Text>
          <Text kind="help" tone="quiet">
            {[professionName(me.profession), me.verification === "verified" ? "verified" : null].filter(Boolean).join(", ")}
          </Text>
        </View>
      </Card>
      {letters.length ? (
        <SelectField
          label="Start from a cover letter"
          value={letterId}
          options={letters.map(({ id, title }) => ({ value: id, label: title }))}
          onChange={(id) => void start(id)}
          isOptional
        />
      ) : null}
      <TextField
        label="Cover note"
        placeholder="Why you fit, and when you can start"
        value={form.note}
        onChange={form.setNote}
        isOptional
        isLong
      />
      <Text kind="help" tone="faint">
        They see your name, profession and whether you are verified. Your phone number isn&apos;t sent.
      </Text>
    </View>
  );
}
