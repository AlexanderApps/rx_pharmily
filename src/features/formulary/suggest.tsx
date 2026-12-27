import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, type Href } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import type { Medicine } from "@/features/catalog/api";
import { useNames } from "@/features/reference-data/api";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { PhotoField } from "@/shared/ui/photo-field";
import { SelectField } from "@/shared/ui/select-field";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { newId } from "@/shared/utils/new-id";
import { isSameName, refreshSuggestions, sendSuggestion, storePackPhoto, useSimilar, type NewSuggestion } from "./api";

const MINE = "/formulary?view=mine" as Href;

const LEAVE = {
  title: "Leave without sending?",
  message: "What you filled in is lost.",
  confirmLabel: "Leave",
  cancelLabel: "Stay",
} as const;

function useSuggestion() {
  const { id: userId } = useMe();
  const client = useQueryClient();
  // The id is the same for every try, so that it can't arrive twice.
  const [draft, setDraft] = useState<NewSuggestion>(() => ({ id: newId(), name: "", group: null, unit: null, why: "", photoUrl: null }));
  const [error, setError] = useState<string | null>(null);
  const similar = useSimilar(useDebounced(draft.name.trim(), 300));

  const send = async (): Promise<boolean> => {
    if (!draft.name.trim()) {
      setError("Write the name and the strength.");
      return false;
    }
    if (similar.some(({ label }) => isSameName(label, draft.name))) {
      setError("This one is in the formulary already.");
      return false;
    }
    try {
      await sendSuggestion(draft, userId);
    } catch (failure) {
      toast.error(`Not sent. ${toAppError(failure).message}`);
      return false;
    }
    await refreshSuggestions(client, userId);
    toast.success("Sent. You get a notification when an admin has decided.");
    return true;
  };

  return {
    draft,
    error,
    similar,
    send,
    change: (values: Partial<NewSuggestion>) => {
      setDraft((before) => ({ ...before, ...values }));
      if (values.name !== undefined) setError(null);
    },
    hasContent: !!(draft.name.trim() || draft.group || draft.unit || draft.why.trim() || draft.photoUrl),
  };
}

/** The first row takes the choice back, as the field may stay empty. */
const optionsOf = (names: string[], value: string | null) => [
  ...(value ? [{ value: "", label: "None" }] : []),
  ...names.map((name) => ({ value: name, label: name })),
];

function Fields({ form: { draft, error, similar, change } }: { form: ReturnType<typeof useSuggestion> }) {
  const groups = useNames("medication_categories");
  const units = useNames("units_of_measurement");
  return (
    <View className="gap-4">
      <TextField
        label="Name and strength"
        placeholder="Azithromycin 250 mg tablets"
        value={draft.name}
        onChange={(name) => change({ name })}
        error={error}
        maxLength={160}
      />
      {similar.length ? <Similar medicines={similar} /> : null}
      <View className="gap-4 web:md:flex-row">
        <View className="web:md:flex-1">
          <SelectField
            label="Group"
            isOptional
            options={optionsOf(groups, draft.group)}
            value={draft.group}
            onChange={(group) => change({ group: group || null })}
          />
        </View>
        <View className="web:md:flex-1">
          <SelectField
            label="Unit"
            isOptional
            options={optionsOf(units, draft.unit)}
            value={draft.unit}
            onChange={(unit) => change({ unit: unit || null })}
          />
        </View>
      </View>
      <TextField
        label="Why should it be added?"
        placeholder="Asked for twice a week. We order it already."
        isOptional
        isLong
        value={draft.why}
        onChange={(why) => change({ why })}
        maxLength={1000}
      />
      <PhotoField
        label="Photo"
        isOptional
        prompt="Add a photo of the pack"
        value={draft.photoUrl}
        onChange={(photoUrl) => change({ photoUrl })}
        upload={storePackPhoto}
      />
    </View>
  );
}

function Similar({ medicines }: { medicines: Medicine[] }) {
  return (
    <View className="rounded-2xl border border-line bg-card p-3.5 web:md:rounded-xl">
      <Text kind="strong">Is it one of these?</Text>
      <Text kind="help" tone="faint">
        They are in the formulary already.
      </Text>
      <View className="pt-1">
        {medicines.map(({ value, label }, index) => (
          <Text key={value} className={`py-2 ${index ? "border-t border-line" : ""}`}>
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function SuggestDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const form = useSuggestion();
  const close = async () => {
    if (!form.hasContent || (await confirm({ ...LEAVE, destructive: true }))) onClose();
  };
  const send = async () => {
    if (await form.send()) router.replace(MINE);
  };
  return (
    <Sheet
      title="Suggest a medicine"
      note="An admin looks at it before it shows in the formulary."
      isOpen={isOpen}
      isWide
      onClose={() => void close()}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={close} />
          <Button isWide="phone" label="Send to an admin" busyLabel="Sending" onPress={send} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-2">
        <Fields form={form} />
      </View>
    </Sheet>
  );
}

/** The same as a page, on a phone. */
export function SuggestScreen() {
  const isPhone = useLayout() === "phone";
  const me = useMe();
  if (!isPhone) return <Redirect href={"/formulary?suggest=1" as Href} />;
  return (
    <FeatureGate feature="Formulary" title="Formulary">
      {can(me, "formulary.request") ? <SuggestPage /> : <Redirect href={MINE} />}
    </FeatureGate>
  );
}

function SuggestPage() {
  const form = useSuggestion();
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: form.hasContent, ...LEAVE });
  const send = async () => {
    if (!(await form.send())) return;
    allowLeaving();
    router.replace(MINE);
  };
  return (
    <Page
      title="Suggest a medicine"
      subtitle="Formulary"
      back={{ label: "Formulary", href: "/formulary" as Href }}
      actions={[{ label: "Send to an admin", icon: "send", kind: "main", busyLabel: "Sending", onPress: send }]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-4 pb-8">
        <Fields form={form} />
      </ScrollView>
    </Page>
  );
}
