import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { FieldRow } from "@/shared/layout/form-page";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { DateField } from "@/shared/ui/date-field";
import { Icon } from "@/shared/ui/icon";
import { Sheet } from "@/shared/ui/sheet";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { useArrowKeys } from "@/shared/ui/use-arrow-keys";
import { newId } from "@/shared/utils/new-id";
import { refreshVitals, saveReading, useLatest, useReading } from "./api";
import { emptyDraft, readDraft, toDraft, type Draft, type DraftErrors } from "./draft";
import { CONTEXTS, KINDS, kindOf, type Reading, type VitalType } from "./kinds";
import { useDeleteReading } from "./use-delete-reading";

export const vitalsHref = (type?: VitalType) => `/vitals${type && type !== "blood_pressure" ? `?type=${type}` : ""}` as Href;

const LEAVE = {
  title: "Leave without saving?",
  message: "What you filled in is lost.",
  confirmLabel: "Leave",
  cancelLabel: "Stay",
} as const;

/** `saved` is the one that is changed. A new one starts with the kind that was looked at. */
function useReadingForm(saved: Reading | undefined, type: VitalType) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const { data: latest } = useLatest(userId);
  // The id is the same for every try, so that it can't be there twice.
  const [id] = useState(() => saved?.id ?? newId());
  const [start] = useState<Draft>(() => (saved ? toDraft(saved) : emptyDraft(type)));
  const [changes, setChanges] = useState<Partial<Draft>>({});
  const [errors, setErrors] = useState<DraftErrors>({});

  const units = Object.fromEntries(KINDS.map((kind) => [kind.type, latest?.[kind.type]?.unit]));
  // The unit they used last is known a moment later than the form is there.
  const draft: Draft = { ...start, ...(saved ? {} : { unit: units[start.type] ?? start.unit }), ...changes };

  return {
    draft,
    errors,
    isNew: !saved,
    hasContent: Object.values(changes).some((value) => (Array.isArray(value) ? value.some(Boolean) : !!value)),
    change: (next: Partial<Draft>) => {
      setChanges((before) => ({ ...before, ...next }));
      setErrors({});
    },
    /** The other fields stay, and the numbers start empty: 122 isn't a weight. */
    changeType: (next: VitalType) => {
      const { numbers, unit } = emptyDraft(next, units);
      setChanges((before) => ({ ...before, type: next, numbers, unit, pulse: "", context: null }));
      setErrors({});
    },
    /** The kind that was saved, or null when something is in the way. */
    save: async (): Promise<VitalType | null> => {
      const result = readDraft(draft);
      if ("errors" in result) {
        setErrors(result.errors);
        return null;
      }
      try {
        await saveReading({ id, ...result.reading }, userId, !saved);
      } catch (error) {
        toast.error(`Not saved. ${toAppError(error).message}`);
        return null;
      }
      await refreshVitals(client, userId);
      toast.success("Saved");
      return result.reading.type;
    },
  };
}

type Form = ReturnType<typeof useReadingForm>;

const withUnit = (label: string, unit: string) => (unit === "a minute" ? `${label} ${unit}` : `${label}, ${unit}`);

function Fields({ form: { draft, errors, isNew, change, changeType } }: { form: Form }) {
  const { type, numbers, unit } = draft;
  const kind = kindOf(type);
  const keyboard = kind.isWhole ? ("number-pad" as const) : ("decimal-pad" as const);
  const number = (index: number) => (
    <TextField
      key={kind.numbers[index]}
      label={withUnit(kind.numbers[index], unit)}
      value={numbers[index]}
      onChange={(text) => change({ numbers: numbers.map((one, at) => (at === index ? text : one)) })}
      error={errors.numbers?.[index]}
      keyboardType={keyboard}
      maxLength={7}
    />
  );
  const pulse = (
    <TextField
      label="Pulse a minute"
      isOptional
      value={draft.pulse}
      onChange={(text) => change({ pulse: text })}
      error={errors.pulse}
      keyboardType="number-pad"
      maxLength={3}
    />
  );
  return (
    <View className="gap-4">
      {isNew ? <KindChoice value={type} onChange={changeType} /> : null}
      {type === "blood_pressure" ? (
        <View className="gap-4 web:md:flex-row web:md:gap-3.5">
          <View className="web:md:flex-[2]">
            <FieldRow isRowOnPhone>{[number(0), number(1)]}</FieldRow>
          </View>
          <View className="web:md:flex-1">{pulse}</View>
        </View>
      ) : (
        <View className="flex-row items-start gap-3.5">
          <View className="min-w-0 flex-1">{number(0)}</View>
          {kind.units.length > 1 ? (
            <View className="min-w-0 flex-1 gap-1.5">
              <Text kind="label" tone="quiet">
                Unit
              </Text>
              <ChoiceRow
                label="Unit"
                options={kind.units.map((value) => ({ value, label: value }))}
                value={unit}
                onChange={(next) => change({ unit: next })}
              />
            </View>
          ) : null}
        </View>
      )}
      {type === "blood_glucose" ? (
        <View className="gap-1.5">
          <Text kind="label" tone="quiet">
            When did you measure it?{" "}
            <Text kind="label" tone="faint" className="font-normal">
              (optional)
            </Text>
          </Text>
          <ChoiceRow label="When did you measure it?" options={CONTEXTS} value={draft.context} onChange={(context) => change({ context })} isSmall />
        </View>
      ) : null}
      <FieldRow isRowOnPhone>
        {[
          <DateField key="day" label="Date" value={draft.day} onChange={(day) => change({ day })} max={new Date()} isShort />,
          <TextField
            key="time"
            label="Time"
            value={draft.time}
            onChange={(time) => change({ time })}
            error={errors.time}
            placeholder="7:10 am"
            autoCapitalize="none"
            maxLength={8}
          />,
        ]}
      </FieldRow>
      <TextField
        label="Note"
        isOptional
        isLong
        isLow
        placeholder="Before breakfast"
        value={draft.note}
        onChange={(note) => change({ note })}
        maxLength={300}
      />
    </View>
  );
}

function KindChoice({ value, onChange }: { value: VitalType; onChange: (type: VitalType) => void }) {
  const item = useArrowKeys(
    KINDS.map((kind) => kind.type),
    value,
    onChange,
  );
  return (
    <View className="gap-1.5">
      <Text kind="label" tone="quiet">
        What did you measure?
      </Text>
      <View role="radiogroup" aria-label="What did you measure?" className="-m-1 flex-row flex-wrap">
        {KINDS.map(({ type, label, icon }, index) => {
          const isChosen = type === value;
          return (
            <View key={type} className="w-1/2 p-1 web:md:w-1/3">
              <Pressable
                role="radio"
                aria-checked={isChosen}
                aria-label={label}
                onPress={() => onChange(type)}
                className={`min-h-12 flex-row items-center justify-center gap-2 rounded-xl border px-2 web:md:min-h-10 web:md:rounded-lg ${isChosen ? "border-primary bg-tint" : "border-strong hover:bg-sunken active:bg-sunken"}`}
                {...item(index)}
              >
                <Icon name={icon} size={18} tone={isChosen ? "onTint" : "quiet"} />
                <Text kind="label" tone={isChosen ? "onTint" : "quiet"} numberOfLines={1} className="font-semibold">
                  {label}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

interface DialogProps {
  type: VitalType;
  /** The one to change. */
  reading?: Reading;
  isOpen: boolean;
  onClose: () => void;
}

export function ReadingDialog({ type, reading, isOpen, onClose }: DialogProps) {
  const form = useReadingForm(reading, type);
  const close = async () => {
    if (!form.hasContent || (await confirm({ ...LEAVE, destructive: true }))) onClose();
  };
  const save = async () => {
    const saved = await form.save();
    if (saved) router.replace(vitalsHref(reading ? type : saved));
  };
  return (
    <Sheet
      title={reading ? `Change ${kindOf(reading.type).label.toLowerCase()}` : "Add reading"}
      isOpen={isOpen}
      isWide
      onClose={() => void close()}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={close} />
          <Button isWide="phone" label="Save reading" busyLabel="Saving" onPress={save} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-1">
        <Fields form={form} />
      </View>
    </Sheet>
  );
}

type Params = { id?: string; type?: string };

const typeOf = (text: string | undefined) => KINDS.find((kind) => kind.type === text)?.type ?? "blood_pressure";

/** The same as a page, on a phone. With an id it changes that one. */
export function ReadingScreen() {
  const isPhone = useLayout() === "phone";
  const { id, type } = useLocalSearchParams<Params>();
  const query = type ? `type=${typeOf(type)}&` : "";
  if (!isPhone) return <Redirect href={`/vitals?${query}${id ? `edit=${id}` : "add=1"}` as Href} />;
  return (
    <FeatureGate feature="RxVital" title="RxVitals">
      {id ? <ChangePage id={id} type={typeOf(type)} /> : <FormPage type={typeOf(type)} />}
    </FeatureGate>
  );
}

function ChangePage({ id, type }: { id: string; type: VitalType }) {
  const { id: userId } = useMe();
  const { data: reading, error, refetch } = useReading(userId, id);
  if (reading) return <FormPage type={type} reading={reading} />;
  return (
    <Page title="Change reading" subtitle="RxVitals" back={{ label: "RxVitals", href: vitalsHref(type) }}>
      {error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton />}
    </Page>
  );
}

function FormPage({ type, reading }: { type: VitalType; reading?: Reading }) {
  const form = useReadingForm(reading, type);
  const remove = useDeleteReading();
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: form.hasContent, ...LEAVE });
  const leave = (to: VitalType) => {
    allowLeaving();
    router.replace(vitalsHref(to));
  };
  const save = async () => {
    const saved = await form.save();
    if (saved) leave(reading ? type : saved);
  };
  return (
    <Page
      title={reading ? `Change ${kindOf(reading.type).label.toLowerCase()}` : "Add reading"}
      subtitle="RxVitals"
      back={{ label: "RxVitals", href: vitalsHref(type) }}
      actions={[
        ...(reading
          ? [
              {
                label: "Delete",
                icon: "trash-can-outline",
                kind: "icon",
                onPress: async () => {
                  if (await remove(reading)) leave(type);
                },
              } as const,
            ]
          : []),
        { label: "Save reading", icon: "content-save-outline", kind: "main", busyLabel: "Saving", onPress: save },
      ]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="p-4 pb-8">
        <Fields form={form} />
      </ScrollView>
    </Page>
  );
}
