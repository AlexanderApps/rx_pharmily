import { useState } from "react";
import { View } from "react-native";
import type { Href } from "expo-router";
import { useMe } from "@/features/auth/me";
import { useCodes, useNames } from "@/features/reference-data/api";
import { FieldRow, FormPage, FormSection } from "@/shared/layout/form-page";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { DateField } from "@/shared/ui/date-field";
import { Icon } from "@/shared/ui/icon";
import { MultiSelectField } from "@/shared/ui/multi-select-field";
import type { Option } from "@/shared/ui/options";
import { SelectField } from "@/shared/ui/select-field";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { checksOf, LONGEST_REQUEST_TITLE, type Draft } from "../draft";
import { ItemsList } from "./items-list";
import { ItemsTable } from "./items-table";
import { PasteList } from "./paste-list";
import { useDraft, type DraftForm } from "./use-draft";
import { WhoSeesIt } from "./who-sees-it";

const LIST = { label: "RxRFQs", href: "/rfqs" as Href };

/** A new RxRFQ, or a draft to go on with. */
export function RequestForm({ start, isFromServer }: { start: Draft; isFromServer: boolean }) {
  const form = useDraft(start, isFromServer);
  const { draft, change, errors, isSaved, isChanged } = form;

  return (
    <FormPage
      page={{
        title: isFromServer ? "Edit draft" : "New RxRFQ",
        subtitle: !isSaved ? undefined : isChanged ? "Changes not saved" : "Draft saved",
        status: <StatusTag of="rxrfq" value="draft" />,
        back: LIST,
        actions: [
          {
            label: "Save draft",
            icon: "content-save-outline",
            onPhone: "bar",
            busyLabel: "Saving",
            onPress: form.save,
          },
          { label: "Publish", icon: "earth", kind: "main", busyLabel: "Publishing", onPress: form.publish },
        ],
      }}
      aside={
        <>
          <WhoSeesIt draft={draft} onChange={change} error={errors.rules} />
          <BeforeYouPublish draft={draft} />
        </>
      }
    >
      <OnLarge>
        <FormSection title="Details">
          <FieldRow widths={[2.2, 1, 1]}>
            <TitleField {...form} />
            <FacilityField {...form} />
            <CategoriesField {...form} />
          </FieldRow>
          <FieldRow widths={[1.3, 1.1, 1.1, 0.8]}>
            <DeadlineField {...form} />
            <DeliveryField {...form} />
            <ShelfLifeField {...form} />
            <CurrencyField {...form} />
          </FieldRow>
        </FormSection>
        <Items {...form} />
      </OnLarge>
      <OnPhone>
        <View className="gap-3.5">
          <TitleField {...form} />
          <FacilityField {...form} />
          <FieldRow isRowOnPhone>
            <DeadlineField {...form} isShort />
            <DeliveryField {...form} isShort />
          </FieldRow>
        </View>
        <Items {...form} />
        <View className="gap-3.5">
          <CategoriesField {...form} />
          <FieldRow isRowOnPhone>
            <ShelfLifeField {...form} />
            <CurrencyField {...form} />
          </FieldRow>
        </View>
      </OnPhone>
      <Terms {...form} />
    </FormPage>
  );
}

function Items({ draft, change, errors }: DraftForm) {
  const [isAdding, setIsAdding] = useState(false);
  const [isPasting, setIsPasting] = useState(false);
  const { items } = draft;
  return (
    <FormSection
      title={`Items (${items.length})`}
      action={
        <>
          <OnLarge>
            <Button kind="plain" icon="clipboard-text-outline" label="Paste a list" onPress={() => setIsPasting(true)} />
          </OnLarge>
          <OnPhone>
            <Button kind="tint" icon="plus" label="Add item" onPress={() => setIsAdding(true)} />
          </OnPhone>
        </>
      }
    >
      <OnLarge>
        <ItemsTable items={items} onChange={(next) => change({ items: next })} showsErrors={!!errors.items} />
      </OnLarge>
      <OnPhone>
        <ItemsList items={items} onChange={(next) => change({ items: next })} isAdding={isAdding} onAdding={setIsAdding} />
      </OnPhone>
      {errors.items ? (
        <Text kind="help" tone="red" role="alert">
          {errors.items}
        </Text>
      ) : null}
      {isPasting ? (
        <PasteList onAdd={(more) => change({ items: [...items, ...more] })} onClose={() => setIsPasting(false)} />
      ) : null}
    </FormSection>
  );
}

const TitleField = ({ draft, change, errors }: DraftForm) => (
  <TextField
    label="Title"
    placeholder="Malaria season stock"
    value={draft.title}
    onChange={(title) => change({ title })}
    maxLength={LONGEST_REQUEST_TITLE}
    error={errors.title}
  />
);

function FacilityField({ draft, change, errors }: DraftForm) {
  const { facilities } = useMe();
  return (
    <SelectField
      label="For facility"
      value={draft.facilityId}
      options={facilities.map(({ id, name }) => ({ value: id, label: name }))}
      onChange={(facilityId) => change({ facilityId })}
      error={errors.facility}
    />
  );
}

const CategoriesField = ({ draft, change, errors }: DraftForm) => (
  <MultiSelectField
    label="Category"
    values={draft.categories}
    options={useNames("rxrfq_categories")}
    onChange={(categories) => change({ categories })}
    error={errors.categories}
  />
);

const DeadlineField = ({ draft, change, errors, isShort }: DraftForm & { isShort?: boolean }) => (
  <DateField
    label="Quotes due"
    value={draft.deadline}
    onChange={(deadline) => change({ deadline })}
    min={new Date()}
    hasTime
    isShort={isShort}
    error={errors.deadline}
  />
);

const DeliveryField = ({ draft, change, errors, isShort }: DraftForm & { isShort?: boolean }) => (
  <DateField
    label="Deliver by"
    value={draft.deliveryDate}
    onChange={(deliveryDate) => change({ deliveryDate })}
    min={draft.deadline}
    isShort={isShort}
    error={errors.deliveryDate}
  />
);

const MONTHS = [0, 3, 6, 9, 12, 18, 24, 36];

function ShelfLifeField({ draft, change }: DraftForm) {
  const months = MONTHS.includes(draft.minShelfLifeMonths)
    ? MONTHS
    : [...MONTHS, draft.minShelfLifeMonths].sort((a, b) => a - b);
  return (
    <SelectField
      label="Shortest shelf life"
      value={String(draft.minShelfLifeMonths)}
      options={months.map((month) => ({ value: String(month), label: month ? `${month} months` : "Any" }))}
      onChange={(month) => change({ minShelfLifeMonths: Number(month) })}
    />
  );
}

/** The one in use is always there, also before the list has loaded. */
const withChosen = (options: Option[], value: string) =>
  !value || options.some((option) => option.value === value) ? options : [{ value, label: value }, ...options];

const CurrencyField = ({ draft, change }: DraftForm) => (
  <SelectField
    label="Currency"
    value={draft.currency}
    options={withChosen(useCodes("currencies"), draft.currency)}
    onChange={(currency) => change({ currency })}
  />
);

function Terms({ draft, change }: DraftForm) {
  const terms = useCodes("incoterms");
  return (
    <FormSection title="Terms and notes">
      <TextField
        label="Terms"
        placeholder="Batch certificates with delivery. Payment within 30 days of invoice."
        value={draft.terms}
        onChange={(value) => change({ terms: value })}
        isOptional
        isLong
      />
      <TextField
        label="Note to suppliers"
        placeholder="Call before you deliver"
        value={draft.note}
        onChange={(note) => change({ note })}
        isOptional
      />
      <FieldRow>
        <SelectField
          label="Delivery terms"
          value={draft.incoterms}
          options={[{ value: "", label: "Not set" }, ...withChosen(terms, draft.incoterms)]}
          onChange={(incoterms) => change({ incoterms })}
          isOptional
        />
        {draft.minShelfLifeMonths ? (
          <View className="web:md:pt-6">
            <Checkbox
              label="Refuse anything with a shorter shelf life"
              isChecked={draft.isShelfLifeStrict}
              onChange={(isShelfLifeStrict) => change({ isShelfLifeStrict })}
            />
          </View>
        ) : null}
      </FieldRow>
    </FormSection>
  );
}

const MARKS = {
  done: { icon: "check-circle-outline", tone: "green", word: "Done" },
  missing: { icon: "circle-outline", tone: "faint", word: "Still to do" },
  note: { icon: "alert-circle-outline", tone: "amber", word: "Look again" },
} as const;

function BeforeYouPublish({ draft }: { draft: Draft }) {
  return (
    <FormSection title="Before you publish">
      <View>
        {checksOf(draft).map(({ label, state }) => {
          const { icon, tone, word } = MARKS[state];
          return (
            <View
              key={label}
              accessible
              aria-label={`${word}: ${label}`}
              className="min-h-[34px] flex-row items-center gap-2 border-b border-line py-1.5"
            >
              <Icon name={icon} size={18} tone={tone} />
              <Text tone={state === "missing" ? "quiet" : "text"} className="shrink web:md:text-label">
                {label}
              </Text>
            </View>
          );
        })}
      </View>
      <Text kind="help" tone="faint">
        Suppliers get a notification as soon as you publish.
      </Text>
    </FormSection>
  );
}
