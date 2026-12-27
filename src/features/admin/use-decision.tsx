import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";
import { refreshAdmin } from "./queues";

interface DecisionOptions {
  /** Which record it is about. What was typed for another one is left behind. */
  id: string;
  /** Who reads the note: "Note to Esi". */
  noteLabel: string;
  /** A no always needs a reason. Some need one for a yes too. */
  isNoteForBoth?: boolean;
  yes: string;
  no?: string;
  /** Asks, or says what is missing. False stops it. */
  check?: () => boolean | Promise<boolean>;
  decide: (isApproved: boolean, note: string) => Promise<unknown>;
  /** "Hilltop Pharmacy is here now" */
  said: (isApproved: boolean) => string;
  /** Shows the next one. */
  onDecided: () => void;
}

// The server's own words are for people here: that someone else was first, for example.
const FOR_PEOPLE = /decided already|not here any more|isn't verified any more|in another organization already/;

/** A yes or a no with a note, for one record at a time. */
export function useDecision(options: DecisionOptions): { decision: { note: ReactNode; buttons: ReactNode }; asks: number } {
  const { id, noteLabel, isNoteForBoth = false, yes, no = "Reject", check, decide, said, onDecided } = options;
  const client = useQueryClient();
  const [typed, setTyped] = useState({ id, note: "", asks: 0 });
  const { note, asks } = typed.id === id ? typed : { note: "", asks: 0 };
  const isMissing = asks > 0 && !note.trim();

  const answer = async (isApproved: boolean) => {
    if ((!isApproved || isNoteForBoth) && !note.trim()) {
      setTyped({ id, note, asks: asks + 1 });
      return;
    }
    if (isApproved && check && !(await check())) return;
    try {
      await decide(isApproved, note.trim());
    } catch (error) {
      const { message, detail } = toAppError(error);
      const isKnown = FOR_PEOPLE.test(detail);
      toast.error(isKnown ? detail : `Not saved. ${message}`);
      if (isKnown) await refreshAdmin(client);
      return;
    }
    toast.success(said(isApproved));
    onDecided();
    void refreshAdmin(client);
  };

  return {
    asks,
    decision: {
      note: (
        <TextField
          label={noteLabel}
          placeholder={isNoteForBoth ? "Needed either way" : "Needed for a no"}
          error={isMissing ? "Say why first." : undefined}
          isOptional={!isNoteForBoth}
          isLong
          isLow
          maxLength={500}
          value={note}
          onChange={(text) => setTyped({ id, note: text, asks })}
        />
      ),
      buttons: (
        <View className="flex-row gap-2.5">
          <Button kind="danger" label={no} busyLabel="Saving" isWide onPress={() => answer(false)} />
          <Button label={yes} busyLabel="Saving" isWide onPress={() => answer(true)} />
        </View>
      ),
    },
  };
}
