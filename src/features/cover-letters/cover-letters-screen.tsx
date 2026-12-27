import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { SettingsListPage, SettingsListRow, type SettingsRecord } from "@/features/settings/settings-list-page";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { formatShortDate } from "@/shared/utils/format-date";
import { goBackOr } from "@/shared/utils/go-back-or";
import { newId } from "@/shared/utils/new-id";
import {
  addLetter,
  changeLetter,
  gistOf,
  LONGEST_LETTER,
  refreshLetters,
  removeLetter,
  useCoverLetters,
  type CoverLetter,
  type LetterText,
} from "./api";

const LETTERS = "/cover-letters" as Href;
/** In the address, for one that isn't saved yet. */
const NEW = "new";
const letterHref = (id?: string) => `/cover-letters/record${id ? `?id=${id}` : ""}` as Href;

const changedOn = ({ changedAt }: CoverLetter) => `Changed ${formatShortDate(changedAt)}`;

/** /cover-letters is the list on a phone. /cover-letters/record is one of them, with the list beside it on a PC. */
export function CoverLettersScreen({ isOnRecord }: { isOnRecord: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: letters, error, refetch } = useCoverLetters();
  // What they typed and didn't save, for each letter. Going to another one doesn't lose it.
  const [drafts, setDrafts] = useState<Record<string, LetterText>>({});

  const isChanged = (letter: CoverLetter) => {
    const draft = drafts[letter.id];
    return !!draft && (draft.title.trim() !== letter.title || draft.body.trim() !== letter.body);
  };
  const hasNew = !!(drafts[NEW]?.title.trim() || drafts[NEW]?.body.trim());
  const { allowLeaving } = useUnsavedChangesGuard({
    hasUnsavedChanges: hasNew || !!letters?.some(isChanged),
    title: "Leave without saving?",
    message: "What you changed in your letters is lost.",
    confirmLabel: "Leave",
    cancelLabel: "Stay",
  });

  const openId = id ?? (isPhone ? undefined : letters?.[0]?.id);
  const open = letters?.find((letter) => letter.id === openId);
  const isNew = openId === NEW;
  const add = () => (isPhone || !isOnRecord ? router.push(letterHref(NEW)) : router.setParams({ id: NEW }));

  const forget = (key: string) => setDrafts((before) => Object.fromEntries(Object.entries(before).filter(([one]) => one !== key)));
  const editor = {
    allowLeaving,
    draft: openId ? drafts[openId] : undefined,
    change: (text: LetterText) => openId && setDrafts((before) => ({ ...before, [openId]: text })),
    forget: () => openId && forget(openId),
  };
  const record = useLetterRecord(open, isNew, editor);
  if (!isPhone && !isOnRecord) return <Redirect href={letterHref()} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={LETTERS} />;

  const state =
    error && !letters ? (
      <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
    ) : !letters ? (
      <RecordSkeleton />
    ) : !letters.length && !isNew ? (
      <StateView
        icon="file-account-outline"
        tone="blue"
        title="No cover letter yet"
        text="Write one here once, and start from it when you apply for a job."
        action={{ label: "New cover letter", onPress: add }}
      />
    ) : isOnRecord && !open && !isNew ? (
      <StateView icon="file-account-outline" title="This letter isn't there" text="It was deleted, or it is someone else's." />
    ) : undefined;

  return (
    <SettingsListPage
      at="letters"
      title="Cover letters"
      listLabel="Cover letters"
      action={{ label: "New cover letter", icon: "plus", hasIcon: true, kind: "main", onPhone: "header", onPress: add }}
      list={(letters ?? []).map((letter) =>
        isPhone ? (
          <LetterCard key={letter.id} letter={letter} />
        ) : (
          <SettingsListRow
            key={letter.id}
            icon="file-account-outline"
            title={letter.title}
            note={isChanged(letter) ? "Not saved yet" : changedOn(letter)}
            href={letterHref(letter.id)}
            isSelected={letter.id === openId}
          />
        ),
      )}
      listNote="Pick one when you apply for a job, and change it there if you like. Only you see these."
      record={record}
      state={state}
      isOnRecord={isOnRecord}
      listHref={LETTERS}
    />
  );
}

function LetterCard({ letter }: { letter: CoverLetter }) {
  return (
    <Card href={letterHref(letter.id)} label={letter.title} className="gap-1 p-3.5">
      <View className="flex-row items-center gap-2">
        <Text kind="bare" numberOfLines={1} className="min-w-0 flex-1 text-[16px] font-semibold leading-[22px]">
          {letter.title}
        </Text>
        <Icon name="chevron-right" size={20} tone="faint" />
      </View>
      <Text tone="quiet" numberOfLines={2}>
        {gistOf(letter.body)}
      </Text>
    </Card>
  );
}

interface Editor {
  draft: LetterText | undefined;
  change: (text: LetterText) => void;
  forget: () => void;
  allowLeaving: () => void;
}

/** The open letter, or an empty one. */
function useLetterRecord(letter: CoverLetter | undefined, isNew: boolean, editor: Editor): SettingsRecord | null {
  const isPhone = useLayout() === "phone";
  const me = useMe();
  const client = useQueryClient();
  // The same for every try at the new one, so that it can't be there twice.
  const [nextId, setNextId] = useState(newId);
  const [errors, setErrors] = useState<{ of?: string; title?: string; body?: string }>({});
  if (!letter && !isNew) return null;

  const key = letter?.id ?? NEW;
  const text: LetterText = editor.draft ?? { title: letter?.title ?? "", body: letter?.body ?? "" };
  const shownErrors = errors.of === key ? errors : {};
  const change = (part: Partial<LetterText>) => {
    editor.change({ ...text, ...part });
    setErrors({});
  };

  const save = async () => {
    const title = text.title.trim() ? undefined : "Give it a name, so you can find it.";
    const body = text.body.trim() ? undefined : "Write the letter first.";
    setErrors({ of: key, title, body });
    if (title || body) return;
    try {
      if (letter) await changeLetter(letter.id, text);
      else await addLetter(nextId, me.id, text);
    } catch (error) {
      return toast.error(`Not saved. ${toAppError(error).message}`);
    }
    await refreshLetters(client);
    editor.forget();
    editor.allowLeaving();
    toast.success("Your letter is saved");
    if (isPhone) return goBackOr(LETTERS);
    if (letter) return;
    setNextId(newId());
    router.setParams({ id: nextId });
  };

  const remove = async () => {
    if (!letter) return;
    const isSure = await confirm({
      title: `Delete “${letter.title}”?`,
      message: "Jobs you applied for keep the letter you sent.",
      confirmLabel: "Delete letter",
      destructive: true,
    });
    if (!isSure) return;
    try {
      await removeLetter(letter.id);
    } catch (error) {
      return toast.error(`Not deleted. ${toAppError(error).message}`);
    }
    editor.forget();
    editor.allowLeaving();
    if (isPhone) goBackOr(LETTERS);
    else router.replace(letterHref());
    await refreshLetters(client);
    toast.success("The letter is deleted");
  };

  return {
    id: key,
    title: letter?.title ?? "New cover letter",
    subtitle: letter ? changedOn(letter) : undefined,
    phoneActions: [
      ...(letter ? [{ label: "Delete", icon: "trash-can-outline" as const, kind: "icon" as const, onPress: () => void remove() }] : []),
      { label: "Save", icon: "content-save-outline", kind: "main", busyLabel: "Saving", onPress: save },
    ],
    tools: letter ? <Button kind="plain" icon="trash-can-outline" label="Delete" onPress={remove} /> : undefined,
    body: (
      <>
        <TextField
          label="Name, only for you"
          value={text.title}
          onChange={(title) => change({ title })}
          error={shownErrors.title}
          maxLength={80}
          placeholder="Weekend locum"
        />
        <TextField
          label="The letter"
          value={text.body}
          onChange={(body) => change({ body })}
          error={shownErrors.body}
          maxLength={LONGEST_LETTER}
          isLong
          isTall
        />
        {isPhone ? null : (
          <View className="flex-row">
            <Button kind="tint" label="Save" busyLabel="Saving" onPress={save} />
          </View>
        )}
      </>
    ),
  };
}
