import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { deviceLine } from "@/lib/device-line";
import { toast } from "@/shared/hooks/use-toast";
import { Banner } from "@/shared/ui/banner";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { SelectField } from "@/shared/ui/select-field";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { refreshAsked, sendAdvice, sendQuestion, sendReport } from "./api";
import { EmergencyNote, EmergencyPanel } from "./emergency";
import type { ConsultCategory, ConsultFormat, PharmacistQuestionCategory, ReportType } from "./types/help.types";
import { ADVICE_ABOUT, EMERGENCY, QUESTION_ABOUT, REPORT_ABOUT, TALK_BY } from "./words";

/** One of the three forms, for a dialog on a PC and a page on a phone. */
export interface AskForm {
  fields: ReactNode;
  /** Left out when there is nothing to send. */
  sendLabel?: string;
  hasContent: boolean;
  /** The id once it is sent, or null when something is in the way. */
  send: () => Promise<string | null>;
}

/** What all three do: keep what was typed, say what is missing, and send it once. */
function useDraft<T extends object>(start: T) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  // The same for every try, so that it can't arrive twice.
  const [id] = useState(newId);
  const [draft, setDraft] = useState(start);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});
  return {
    draft,
    errors,
    change: (values: Partial<T>) => {
      setDraft((before) => ({ ...before, ...values }));
      setErrors({});
    },
    sendWhenRight: async (
      problems: Partial<Record<keyof T, string | false>>,
      send: (id: string, userId: string) => Promise<unknown>,
      done: string,
    ): Promise<string | null> => {
      const found = Object.fromEntries(Object.entries(problems).filter(([, problem]) => problem)) as Partial<Record<keyof T, string>>;
      setErrors(found);
      if (Object.keys(found).length) return null;
      try {
        await send(id, userId);
      } catch (error) {
        toast.error(`Not sent. ${toAppError(error).message}`);
        return null;
      }
      await refreshAsked(client, userId);
      toast.success(done);
      return id;
    },
  };
}

const TOLD = "Sent. You get a notification when there is an answer.";

const Label = ({ children }: { children: string }) => (
  <Text kind="label" tone="quiet">
    {children}
  </Text>
);

const QUESTION_OPTIONS = QUESTION_ABOUT.map((option) => ({ ...option, isDanger: option.value === EMERGENCY }));

export function useQuestionForm(): AskForm {
  const { draft, errors, change, sendWhenRight } = useDraft<{ about: PharmacistQuestionCategory; medicine: string; text: string }>({
    about: "Drug Interaction",
    medicine: "",
    text: "",
  });
  const isEmergency = draft.about === EMERGENCY;
  return {
    hasContent: !!(draft.medicine.trim() || draft.text.trim()),
    sendLabel: isEmergency ? undefined : "Send question",
    // Someone who may have been poisoned isn't put in a line, whatever is pressed.
    send: async () =>
      isEmergency
        ? null
        : sendWhenRight(
            { text: !draft.text.trim() && "Write your question." },
            (id, userId) => sendQuestion(id, userId, draft.about, draft.medicine, draft.text),
            TOLD,
          ),
    fields: (
      <View className="gap-4">
        {isEmergency ? null : <EmergencyNote />}
        <View className="gap-1.5">
          <Label>What is it about?</Label>
          <ChoiceRow
            label="What is it about?"
            options={QUESTION_OPTIONS}
            value={draft.about}
            onChange={(about) => change({ about })}
            isSmall
            isFitted="always"
          />
        </View>
        {isEmergency ? (
          <EmergencyPanel />
        ) : (
          <>
            <TextField
              label="Medicine"
              isOptional
              placeholder="Metformin"
              value={draft.medicine}
              onChange={(medicine) => change({ medicine })}
              maxLength={120}
            />
            <TextField
              label="Your question"
              isLong
              placeholder="I take metformin twice a day and I have a cold. Can I take a cold remedy on the same day?"
              help="Only you and the people who answer can read it. Leave out names."
              value={draft.text}
              onChange={(text) => change({ text })}
              error={errors.text}
              maxLength={1500}
            />
          </>
        )}
      </View>
    ),
  };
}

export function useAdviceForm(): AskForm {
  const { draft, errors, change, sendWhenRight } = useDraft<{ about: ConsultCategory | null; subject: string; text: string; by: ConsultFormat }>({
    about: null,
    subject: "",
    text: "",
    by: "chat",
  });
  return {
    hasContent: !!(draft.about || draft.subject.trim() || draft.text.trim()),
    sendLabel: "Send",
    send: () =>
      sendWhenRight(
        {
          about: !draft.about && "Choose what it is about.",
          subject: !draft.subject.trim() && "Say it in a few words.",
          text: !draft.text.trim() && "Write what you would like to know.",
        },
        (id, userId) => sendAdvice(id, userId, draft.about ?? "Other", draft.subject, draft.text, draft.by),
        TOLD,
      ),
    fields: (
      <View className="gap-4">
        <Banner tone="blue" icon="account-tie-outline" text="Someone with years in pharmacy answers, usually within a few days." />
        <SelectField label="About" options={ADVICE_ABOUT} value={draft.about} onChange={(about) => change({ about })} error={errors.about} />
        <TextField
          label="In a few words"
          placeholder="Opening a second branch in Koforidua"
          value={draft.subject}
          onChange={(subject) => change({ subject })}
          error={errors.subject}
          maxLength={120}
        />
        <TextField
          label="What would you like to know?"
          isLong
          placeholder="We run one pharmacy in Aburi. Which papers do we need first, and how long do they take?"
          value={draft.text}
          onChange={(text) => change({ text })}
          error={errors.text}
          maxLength={2000}
        />
        <View className="gap-1.5">
          <Label>How would you like to talk?</Label>
          <ChoiceRow label="How would you like to talk?" options={TALK_BY} value={draft.by} onChange={(by) => change({ by })} isSmall />
        </View>
      </View>
    ),
  };
}

export function useReportForm(): AskForm {
  const { draft, errors, change, sendWhenRight } = useDraft<{ about: ReportType; subject: string; text: string; person: string }>({
    about: "bug",
    subject: "",
    text: "",
    person: "",
  });
  const isApp = draft.about === "bug";
  return {
    hasContent: !!(draft.subject.trim() || draft.text.trim() || draft.person.trim()),
    sendLabel: "Send report",
    send: () =>
      sendWhenRight(
        { subject: !draft.subject.trim() && "Say it in a few words.", text: !draft.text.trim() && "Write what happened." },
        (id, userId) =>
          sendReport(id, userId, draft.about, draft.subject, isApp ? `${draft.text.trim()}\n\n${deviceLine()}` : draft.text, draft.person),
        "Sent. An admin looks at it.",
      ),
    fields: (
      <View className="gap-4">
        <View className="gap-1.5">
          <Label>What is it about?</Label>
          <ChoiceRow
            label="What is it about?"
            options={REPORT_ABOUT.map(({ value, label }) => ({ value, label }))}
            value={draft.about}
            onChange={(about) => change({ about })}
            isSmall
            isFitted="always"
          />
        </View>
        {draft.about === "user" ? (
          <TextField
            label="Who is it about?"
            isOptional
            help="Their name here. They aren't told who reported it."
            value={draft.person}
            onChange={(person) => change({ person })}
            maxLength={120}
          />
        ) : null}
        <TextField
          label="In a few words"
          placeholder={isApp ? "The app closed while I sent a quote" : undefined}
          value={draft.subject}
          onChange={(subject) => change({ subject })}
          error={errors.subject}
          maxLength={120}
        />
        <TextField
          label="What happened?"
          isLong
          placeholder={isApp ? "I pressed Send quote and the app closed. It happened twice." : undefined}
          help={isApp ? "We add which phone and version of the app you use, so you don't have to." : undefined}
          value={draft.text}
          onChange={(text) => change({ text })}
          error={errors.text}
          maxLength={2000}
        />
      </View>
    ),
  };
}
