import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { isSameName, useSimilar } from "@/features/formulary/api";
import { toAppError } from "@/lib/app-error";
import { useDebounced } from "@/shared/hooks/use-debounced";
import type { RecordView } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Card } from "@/shared/ui/card";
import { DetailRows } from "@/shared/ui/detail-rows";
import { Icon } from "@/shared/ui/icon";
import { Section } from "@/shared/ui/section";
import { Sheet } from "@/shared/ui/sheet";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { statusWord } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { firstNameOf } from "@/shared/utils/format";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { PressedName } from "../pressed-name";
import { useDecision } from "../use-decision";
import { addSuggested, declineSuggestion, isWaiting, useSuggestionCase, type SuggestionCase } from "./api";
import { draftFromName, medicineErrors, NO_MEDICINE, type MedicineDraft } from "./medicine";
import { MedicineFields } from "./medicine-fields";

/** One suggestion, with the medicine the way it will be in the formulary. */
export function useSuggestionRecord(id: string | undefined, onDecided: () => void): { record: RecordView | null; state?: ReactNode } {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isWide = layout === "pc" || layout === "large";
  const { data: found, error, refetch } = useSuggestionCase(id);
  const [work, setWork] = useState<{ id: string; draft: MedicineDraft | null; isAsked: boolean }>({ id: "", draft: null, isAsked: false });
  const mine = work.id === id ? work : { draft: null, isAsked: false };
  const draft = mine.draft ?? (found ? draftFromName(found.name, found.group, found.unit) : NO_MEDICINE);
  const similar = useSimilar(useDebounced(draft.name.trim(), 300));
  const twin = similar.find(({ label }) => isSameName(label, draft.name));
  const errors = { ...medicineErrors(draft), ...(twin && draft.name.trim() ? { name: "This name is in the formulary already." } : {}) };
  const change = (values: Partial<typeof mine>) => setWork({ ...mine, ...values, id: id ?? "" });

  const canDecide = !!found && isWaiting(found.status);
  const firstName = firstNameOf(found?.person ?? "");
  const { decision, asks } = useDecision({
    id: id ?? "",
    noteLabel: `Note to ${firstName}`,
    answers: canDecide
      ? [
          { label: "Don’t add", kind: "danger", needsNote: true, save: (note) => declineSuggestion(found.id, note), said: `${firstName} hears why it isn’t added` },
          {
            label: "Add it",
            kind: "main",
            check: () => {
              change({ isAsked: true });
              return !Object.keys(errors).length;
            },
            save: (note) => addSuggested(found.id, draft, note),
            said: `${draft.name.trim()} is in the formulary`,
          },
        ]
      : [],
    onDecided,
  });

  if (!id) return { record: null };
  if (!found) {
    return { record: null, state: error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton /> };
  }
  const { name, person, personId, createdAt, status, reason, addedAs, sentCount, addedCount } = found;
  const about = (
    <>
      <DetailRows
        details={[
          { label: "Suggested by", value: <PressedName id={personId} name={person} /> },
          { label: "Their suggestions", value: `${sentCount}, ${addedCount} added` },
        ]}
      />
      {canDecide && similar.length ? (
        <Section title="In the formulary already">
          <View className="gap-0.5">
            {similar.map(({ value, label }) => (
              <Text key={value} tone="quiet">
                {label}
              </Text>
            ))}
          </View>
        </Section>
      ) : null}
      {canDecide ? (
        <Text kind="help" tone="faint">
          {firstName} gets a notification either way.
        </Text>
      ) : null}
    </>
  );
  return {
    record: {
      id,
      code: isPhone ? "Suggestion" : `Suggested ${timeAgoInText(createdAt)} by ${person}`,
      title: name,
      when: `${timeAgoInText(createdAt)}, by ${person}`.replace(/^./, (letter) => letter.toUpperCase()),
      status: <Tag {...statusWord("suggestion", status)} />,
      aside: isWide ? about : undefined,
      body: (
        <>
          <Asked found={found} />
          {isWide ? null : about}
          {canDecide ? (
            <Card className="gap-4 p-4">
              <Text kind="strong" role="heading" aria-level={3}>
                As it will be in the formulary
              </Text>
              <MedicineFields draft={draft} errors={mine.isAsked ? errors : {}} onChange={(values) => change({ draft: { ...draft, ...values } })} />
            </Card>
          ) : (
            <Banner
              tone={status === "merged" ? "green" : "red"}
              icon="message-text-outline"
              title={status === "merged" ? "In the formulary." : "What they read."}
              text={status === "merged" ? (addedAs ? `Added as “${addedAs}”.` : "") : (reason ?? "No reason was given.")}
            />
          )}
        </>
      ),
      decision,
      followKey: asks,
    },
  };
}

/** The pack they photographed, and why they want it. */
function Asked({ found: { why, photoUrl, name } }: { found: SuggestionCase }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View className="flex-row items-center gap-3.5">
      {photoUrl ? (
        <Pressable
          role="button"
          aria-label="See the whole photo"
          onPress={() => setIsOpen(true)}
          className="h-[72px] w-[72px] overflow-hidden rounded-xl bg-sunken active:opacity-80 web:md:h-[92px] web:md:w-[92px]"
        >
          <Image source={photoUrl} style={{ width: "100%", height: "100%" }} contentFit="cover" alt="" />
        </Pressable>
      ) : (
        <View className="h-[72px] w-[72px] items-center justify-center rounded-xl bg-tint web:md:h-[92px] web:md:w-[92px]">
          <Icon name="pill" size={32} tone="onTint" />
        </View>
      )}
      <Text tone={why ? "quiet" : "faint"} selectable className="min-w-0 flex-1">
        {why ? `“${why}”` : "They gave no reason."}
      </Text>
      {photoUrl ? (
        <Sheet title={name} isOpen={isOpen} onClose={() => setIsOpen(false)} isWide>
          {isOpen ? (
            <View className="px-5 pt-1">
              <Image source={photoUrl} style={{ width: "100%", height: 420 }} contentFit="contain" alt={name} />
            </View>
          ) : null}
        </Sheet>
      ) : null}
    </View>
  );
}
