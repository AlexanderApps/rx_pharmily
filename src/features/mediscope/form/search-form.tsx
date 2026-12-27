import type { Href } from "expo-router";
import { View } from "react-native";
import { AudienceSection } from "@/features/audience/audience-section";
import { useMe } from "@/features/auth/me";
import { searchMedicines } from "@/features/catalog/api";
import { AppError } from "@/lib/app-error";
import { uploadAppImage } from "@/lib/app-image-storage";
import { FieldRow, FormPage, FormSection } from "@/shared/layout/form-page";
import type { PageAction } from "@/shared/layout/page-info";
import { DateField } from "@/shared/ui/date-field";
import { Icon } from "@/shared/ui/icon";
import { PhotoField } from "@/shared/ui/photo-field";
import { SearchPicker } from "@/shared/ui/search-picker";
import { SelectField } from "@/shared/ui/select-field";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { checksOf, type Draft } from "../draft";
import { useDraft, type DraftForm, type StartFrom } from "./use-draft";

const LIST = { label: "MediScope", href: "/mediscope" as Href };
const TITLES: Record<StartFrom, string> = { nothing: "New search", draft: "Edit draft", open: "Edit search" };

interface SearchFormProps {
  start: Draft;
  from: StartFrom;
  /** People answered this medicine, so it can't become another one. */
  hasAnswers?: boolean;
}

export function SearchForm({ start, from, hasAnswers = false }: SearchFormProps) {
  const form = useDraft(start, from);
  const { draft, change, errors, isSaved, isChanged } = form;
  const isOpen = from === "open";
  const actions: PageAction[] = [
    ...(isOpen
      ? []
      : [
          {
            label: "Save draft",
            icon: "content-save-outline",
            onPhone: "bar",
            busyLabel: "Saving",
            onPress: form.save,
          } satisfies PageAction,
        ]),
    {
      label: isOpen ? "Save changes" : "Publish",
      icon: isOpen ? "content-save-outline" : "earth",
      kind: "main",
      busyLabel: isOpen ? "Saving" : "Publishing",
      onPress: form.finish,
    },
  ];

  return (
    <FormPage
      page={{
        title: TITLES[from],
        subtitle: !isSaved ? undefined : isChanged ? "Changes not saved" : isOpen ? undefined : "Draft saved",
        status: <StatusTag of="mediscope" value={isOpen ? "published" : "draft"} />,
        back: LIST,
        actions,
      }}
      aside={
        <>
          <AudienceSection scope={draft.scope} rules={draft.rules} onChange={change} error={errors.rules} />
          {isOpen ? null : <BeforeYouPublish draft={draft} />}
        </>
      }
    >
      <FormSection title="What are you looking for?">
        {hasAnswers ? (
          <TextField
            label="Medicine or product"
            value={draft.product}
            onChange={() => {}}
            isLocked
            help="There are answers for this one. Start a new search for something else."
          />
        ) : (
          <SearchPicker
            label="Medicine or product"
            placeholder="Enoxaparin 40 mg injection"
            value={draft.product ? { value: draft.product, label: draft.product } : null}
            onChange={(medicine) => change({ product: medicine?.label ?? "", isCustomProduct: false })}
            onUseTyped={(product) => change({ product, isCustomProduct: true })}
            search={searchMedicines}
            searchKey={["medicines"]}
            error={errors.product}
          />
        )}
        <TextField
          label="Details"
          placeholder="Needed for a patient on Wednesday, 10 pre-filled syringes. Any brand is fine."
          value={draft.note}
          onChange={(note) => change({ note })}
          isOptional
          isLong
        />
        <PhotoField
          label="Photo"
          prompt="Add a photo of the pack"
          value={draft.photoUrl}
          onChange={(photoUrl) => change({ photoUrl })}
          upload={storePhoto}
          isOptional
        />
      </FormSection>
      <FormSection title="Who and when">
        <FieldRow>
          <FacilityField {...form} />
          <DateField
            label="Closes"
            value={draft.deadline}
            onChange={(deadline) => change({ deadline })}
            min={new Date()}
            hasTime
            error={errors.deadline}
          />
        </FieldRow>
      </FormSection>
    </FormPage>
  );
}

async function storePhoto(uri: string, fileName: string): Promise<string> {
  const result = await uploadAppImage(uri, "mediscope", fileName);
  if (!result.ok) throw new AppError("other", result.error);
  return result.url;
}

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

function BeforeYouPublish({ draft }: { draft: Draft }) {
  return (
    <FormSection title="Before you publish">
      <View>
        {checksOf(draft).map(({ label, isDone }) => (
          <View
            key={label}
            accessible
            aria-label={`${isDone ? "Done" : "Still to do"}: ${label}`}
            className="min-h-[34px] flex-row items-center gap-2 border-b border-line py-1.5"
          >
            <Icon name={isDone ? "check-circle-outline" : "circle-outline"} size={18} tone={isDone ? "green" : "faint"} />
            <Text tone={isDone ? "text" : "quiet"} className="shrink web:md:text-label">
              {label}
            </Text>
          </View>
        ))}
      </View>
      <Text kind="help" tone="faint">
        Pharmacies get a notification as soon as you publish.
      </Text>
    </FormSection>
  );
}
