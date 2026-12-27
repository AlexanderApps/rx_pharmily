import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import type { FaqItem } from "@/features/help/api";
import { confirm } from "@/shared/hooks/use-confirm";
import type { RecordView } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { FoldRow } from "@/shared/ui/fold-row";
import { Section } from "@/shared/ui/section";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { useAct } from "../use-act";
import { addAnswer, changeAnswer, deleteAnswer, NEW, refreshAnswers } from "./api";

const ANOTHER = "another group";

interface Work {
  /** Which one it is about. What was typed for another one is left behind. */
  for: string;
  draft: FaqItem;
  isNewGroup: boolean;
  isAsked: boolean;
}

interface AnswerRecordOptions {
  /** Opens it after it was added, or nothing after it was deleted. */
  onOpen: (id: string | undefined) => void;
}

/** One question with its answer, to write or change. */
export function useAnswerRecord(id: string | undefined, items: FaqItem[], { onOpen }: AnswerRecordOptions): RecordView | null {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const client = useQueryClient();
  const act = useAct();
  const [work, setWork] = useState<Work | null>(null);
  const isNew = id === NEW;
  const saved = items.find((item) => item.id === id);
  if (!id || (!isNew && !saved)) return null;

  const start: Work = { for: id, draft: saved ?? { id: "", question: "", answer: "", category: items[0]?.category ?? "" }, isNewGroup: false, isAsked: false };
  const { draft, isNewGroup, isAsked } = work?.for === id ? work : start;
  // The id is the same for every try, so that it can't arrive twice.
  const change = (values: Partial<FaqItem>, more: Partial<Work> = {}) =>
    setWork({ for: id, isNewGroup, isAsked, ...more, draft: { ...draft, id: draft.id || newId(), ...values } });
  const isChanged = isNew || !saved || draft.question !== saved.question || draft.answer !== saved.answer || draft.category !== saved.category;
  const groups = [...new Set(items.map(({ category }) => category))];

  const save = async () => {
    change({}, { isAsked: true });
    if (!draft.question.trim() || !draft.answer.trim() || !draft.category.trim()) return;
    if (!(await act(() => (isNew ? addAnswer(draft) : changeAnswer(draft)), isNew ? "The question is in RxHelp" : "The answer is changed"))) return;
    await refreshAnswers(client);
    setWork(null);
    if (isNew) onOpen(draft.id);
  };
  const remove = async () => {
    const isSure = await confirm({
      title: "Delete this question?",
      message: "Nobody finds it in RxHelp any more. It can’t be brought back.",
      confirmLabel: "Delete",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!isSure || !(await act(() => deleteAnswer(id), "The question is deleted"))) return;
    await refreshAnswers(client);
    onOpen(undefined);
  };
  const missing = (text: string, words: string) => (isAsked && !text.trim() ? words : undefined);
  const preview = (
    <Section title="How people see it">
      <Card className="px-4 py-1">
        <FoldRow title={draft.question.trim() || "Your question"} text={draft.answer.trim() || "Your answer"} isOpen onToggle={() => undefined} />
      </Card>
    </Section>
  );
  const saveButton = <Button label={isNew ? "Add it" : "Save"} busyLabel="Saving" isWide="phone" isDisabled={!isChanged} onPress={save} />;
  return {
    id,
    title: isNew ? "New question" : isPhone ? "Answer" : (saved?.question ?? ""),
    when: isPhone ? "RxHelp" : draft.category,
    actions: isPhone && !isNew ? [{ label: "Delete", icon: "trash-can-outline", kind: "icon", onPress: remove }] : [],
    aside: layout === "pc" || layout === "large" ? preview : undefined,
    body: (
      <View className="max-w-[720px] gap-4">
        <TextField
          label="Question"
          value={draft.question}
          onChange={(question) => change({ question })}
          error={missing(draft.question, "Write the question.")}
          maxLength={200}
        />
        <TextField
          label="Answer"
          value={draft.answer}
          onChange={(answer) => change({ answer })}
          error={missing(draft.answer, "Write the answer.")}
          isLong
          maxLength={2000}
        />
        <SelectField
          label="Group"
          options={[...groups.map((name) => ({ value: name, label: name })), { value: ANOTHER, label: "Another group" }]}
          value={isNewGroup ? ANOTHER : draft.category}
          onChange={(name) => (name === ANOTHER ? change({ category: "" }, { isNewGroup: true }) : change({ category: name }, { isNewGroup: false }))}
        />
        {isNewGroup ? (
          <TextField
            label="Name of the group"
            value={draft.category}
            onChange={(category) => change({ category })}
            error={missing(draft.category, "Give the group a name.")}
            maxLength={40}
          />
        ) : null}
        {isPhone ? null : (
          <View className="flex-row justify-between gap-2.5">
            {isNew ? <View /> : <Button kind="danger" label="Delete" onPress={remove} />}
            {saveButton}
          </View>
        )}
        {layout === "tablet" ? preview : null}
      </View>
    ),
    decision: isPhone ? { buttons: saveButton } : undefined,
  };
}
