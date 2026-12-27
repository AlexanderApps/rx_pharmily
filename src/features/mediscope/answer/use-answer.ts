import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { mediscopeKeys, sendAnswer, type Answer, type SearchRecord } from "../api";
import { answerTextOf, newAnswer, toSend, whatIsMissing, type AnswerErrors, type AnswerText } from "./answer-draft";

export interface AnswerForm {
  answer: AnswerText;
  facilities: { id: string; name: string }[];
  change: (values: Partial<AnswerText>) => void;
  /** Shown once someone tried to send, and gone as soon as each is put right. */
  errors: AnswerErrors;
  isChanged: boolean;
  isNew: boolean;
  /** Whether it was sent. What went wrong has been said by then. */
  send: () => Promise<boolean>;
}

/** A new answer, or `sent` to change one. */
export function useAnswer(search: SearchRecord, sent: Answer | undefined): AnswerForm {
  const me = useMe();
  const client = useQueryClient();
  // Whoever asked can't answer, also when they have another facility.
  const facilities = me.facilities.filter((facility) => facility.id !== search.facilityId);
  const [start] = useState(() => (sent ? answerTextOf(sent) : newAnswer(facilities)));
  const [answer, setAnswer] = useState(start);
  const [isTried, setIsTried] = useState(false);

  const send = async (): Promise<boolean> => {
    const ready = toSend(answer, facilities);
    if (!ready) {
      setIsTried(true);
      return false;
    }
    try {
      await sendAnswer(ready, search.id, me.id, !sent);
    } catch (error) {
      const { kind, message } = toAppError(error);
      toast.error(kind === "not-found" ? "Not sent. They closed this search." : `Not sent. ${message}`);
      if (kind === "not-found") void client.invalidateQueries({ queryKey: mediscopeKeys.all });
      return false;
    }
    toast.success(sent ? "Answer changed" : `Answer sent to ${search.facilityName}`);
    void client.invalidateQueries({ queryKey: mediscopeKeys.all });
    return true;
  };

  return {
    answer,
    facilities,
    change: (values) => setAnswer((before) => ({ ...before, ...values })),
    errors: isTried ? whatIsMissing(answer) : {},
    isChanged: answer !== start,
    isNew: !sent,
    send,
  };
}
