import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";
import { useAct } from "./use-act";

export interface Answer {
  /** "Approve" */
  label: string;
  /** Red for a no. An outline one stands over the others: it changes nothing for the person. */
  kind: "main" | "danger" | "outline";
  /** They read the note, so this one can't do without it. */
  needsNote?: boolean;
  /** Asks, or says what is missing. False stops it. */
  check?: () => boolean | Promise<boolean>;
  save: (note: string) => Promise<unknown>;
  /** "Hilltop Pharmacy is here now" */
  said: string;
}

interface DecisionOptions {
  /** Which record it is about. What was typed for another one is left behind. */
  id: string;
  /** Who reads the note: "Note to Esi". */
  noteLabel?: string;
  answers: Answer[];
  /** Over the answers, for what decides nothing: a button to write to them. */
  extra?: ReactNode;
  /** Shows the next one. */
  onDecided: () => void;
}

/** What an admin can answer, with a note, for one record at a time. */
export function useDecision({ id, noteLabel = "Note", answers, extra, onDecided }: DecisionOptions): { decision?: { note?: ReactNode; buttons: ReactNode }; asks: number } {
  const act = useAct();
  const [typed, setTyped] = useState({ id, note: "", asks: 0 });
  const { note, asks } = typed.id === id ? typed : { note: "", asks: 0 };
  if (!answers.length) return { asks: 0 };

  const give = async ({ needsNote, check, save, said }: Answer) => {
    if (needsNote && !note.trim()) {
      setTyped({ id, note, asks: asks + 1 });
      return;
    }
    if (check && !(await check())) return;
    await act(() => save(note.trim()), said, onDecided);
  };

  const needing = answers.filter(({ needsNote }) => needsNote);
  const isAlways = needing.length === answers.length;
  const button = (answer: Answer) => (
    <Button key={answer.label} kind={answer.kind} label={answer.label} busyLabel="Saving" isWide onPress={() => give(answer)} />
  );
  const quiet = answers.filter(({ kind }) => kind === "outline");
  const loud = answers.filter(({ kind }) => kind !== "outline");
  return {
    asks,
    decision: {
      note: needing.length ? (
        <TextField
          label={noteLabel}
          placeholder={isAlways ? "Needed" : `Needed for “${needing.map(({ label }) => label).join("” or “")}”`}
          error={asks > 0 && !note.trim() ? "Say why first." : undefined}
          isOptional={!isAlways}
          isLong
          isLow
          maxLength={500}
          value={note}
          onChange={(text) => setTyped({ id, note: text, asks })}
        />
      ) : undefined,
      buttons: (
        <View className="gap-2.5">
          {extra}
          {quiet.map((answer) => (
            <View key={answer.label} className="flex-row">
              {button(answer)}
            </View>
          ))}
          {loud.length ? <View className="flex-row gap-2.5">{loud.map(button)}</View> : null}
        </View>
      ),
    },
  };
}
