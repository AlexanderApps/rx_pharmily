import type { Href } from "expo-router";
import { useState } from "react";
import { AudienceSection } from "@/features/audience/audience-section";
import { useMe } from "@/features/auth/me";
import { FieldRow, FormPage, FormSection } from "@/shared/layout/form-page";
import { OnLarge, OnPhone } from "@/shared/layout/on-size";
import { Button } from "@/shared/ui/button";
import { CheckList } from "@/shared/ui/check-list";
import { MultiSelectField } from "@/shared/ui/multi-select-field";
import { SelectField } from "@/shared/ui/select-field";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { checksOf, type Draft } from "../draft";
import { DONATION_CATEGORIES } from "../utils/donation-categories";
import { ItemsList } from "./items-list";
import { ItemsTable } from "./items-table";
import { useDraft, type DraftForm } from "./use-draft";

const LIST = { label: "Donations", href: "/donations" as Href };

/** A new donation, or one that is posted already. */
export function DonationForm({ start, isPosted }: { start: Draft; isPosted: boolean }) {
  const form = useDraft(start, isPosted);
  const { draft, change, errors, isChanged } = form;
  const { facilities } = useMe();
  return (
    <FormPage
      page={{
        title: isPosted ? "Edit donation" : "Give a donation",
        subtitle: isPosted && isChanged ? "Changes not saved" : undefined,
        back: LIST,
        actions: [
          {
            label: isPosted ? "Save changes" : "Post donation",
            icon: isPosted ? "content-save-outline" : "earth",
            kind: "main",
            busyLabel: isPosted ? "Saving" : "Posting",
            onPress: form.finish,
          },
        ],
      }}
      aside={
        <>
          <AudienceSection scope={draft.scope} rules={draft.rules} onChange={change} error={errors.rules} />
          {isPosted ? null : (
            <CheckList
              title="Before you post"
              checks={checksOf(draft)}
              note="Facilities get a notification as soon as you post it. You decide who gets what."
            />
          )}
        </>
      }
    >
      <Items {...form} />
      <FormSection title="About this donation">
        <FieldRow>
          <SelectField
            label="From facility"
            value={draft.facilityId}
            options={facilities.map(({ id, name }) => ({ value: id, label: name }))}
            onChange={(facilityId) => change({ facilityId })}
            error={errors.facility}
          />
          <MultiSelectField
            label="Category"
            values={draft.categories}
            options={[...DONATION_CATEGORIES]}
            onChange={(categories) => change({ categories })}
            error={errors.categories}
          />
        </FieldRow>
        <TextField
          label="Note"
          placeholder="Surplus after a stock count. Kept below 25 °C, boxes unopened."
          value={draft.note}
          onChange={(note) => change({ note })}
          isOptional
          isLong
        />
        <TextField
          label="How they get it"
          placeholder="Collection only, weekdays until 5 pm"
          value={draft.terms}
          onChange={(terms) => change({ terms })}
          isOptional
        />
      </FormSection>
    </FormPage>
  );
}

function Items({ draft, change, errors }: DraftForm) {
  const [isAdding, setIsAdding] = useState(false);
  const { items } = draft;
  return (
    <FormSection
      title="What are you giving?"
      action={
        <OnPhone>
          <Button kind="tint" icon="plus" label="Add item" onPress={() => setIsAdding(true)} />
        </OnPhone>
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
    </FormSection>
  );
}
