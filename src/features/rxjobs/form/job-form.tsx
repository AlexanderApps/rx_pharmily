import type { Href } from "expo-router";
import { useNames } from "@/features/reference-data/api";
import { FieldRow, FormPage, FormSection } from "@/shared/layout/form-page";
import { CheckList } from "@/shared/ui/check-list";
import { DateField } from "@/shared/ui/date-field";
import { MultiSelectField } from "@/shared/ui/multi-select-field";
import { SelectField } from "@/shared/ui/select-field";
import { SwitchRow } from "@/shared/ui/switch-row";
import { TextField } from "@/shared/ui/text-field";
import { JOB_TYPES, type EmployerOption } from "../api";
import { checksOf, endOfDay, type Draft } from "../draft";
import type { JobType } from "../types/rxjobs.types";
import { useDraft, type DraftForm } from "./use-draft";

const LIST = { label: "RxJobs", href: "/jobs" as Href };

interface JobFormProps {
  start: Draft;
  employers: EmployerOption[];
  isPosted: boolean;
}

/** A new job, or one that is posted already. */
export function JobForm({ start, employers, isPosted }: JobFormProps) {
  const form = useDraft(start, employers, isPosted);
  const { draft, change, errors, isChanged } = form;
  const categories = useNames("job_categories");
  return (
    <FormPage
      page={{
        title: isPosted ? "Edit job" : "Post a job",
        subtitle: isPosted && isChanged ? "Changes not saved" : undefined,
        back: LIST,
        actions: [
          {
            label: isPosted ? "Save changes" : "Post job",
            icon: isPosted ? "content-save-outline" : "earth",
            kind: "main",
            busyLabel: isPosted ? "Saving" : "Posting",
            onPress: form.finish,
          },
        ],
      }}
      aside={
        <>
          <FormSection title="How it is found">
            <MultiSelectField
              label="Categories"
              values={draft.categories}
              options={categories}
              onChange={(next) => change({ categories: next })}
              isOptional
            />
            <SwitchRow
              label="Needed now"
              help="Shows in amber in the list, so people see it first."
              isOn={draft.isNeededNow}
              onChange={(isNeededNow) => change({ isNeededNow })}
            />
          </FormSection>
          {isPosted ? null : (
            <CheckList
              title="Before you post"
              checks={checksOf(draft)}
              note="People looking for work get a notification as soon as you post it."
            />
          )}
        </>
      }
    >
      <FormSection title="The job">
        <TextField
          label="Title"
          placeholder="Weekend locum pharmacist"
          value={draft.title}
          onChange={(title) => change({ title })}
          maxLength={120}
          error={errors.title}
        />
        <Hiring {...form} />
        <FieldRow isRowOnPhone>
          <SelectField
            label="Type"
            value={draft.type}
            options={(Object.keys(JOB_TYPES) as JobType[]).map((type) => ({ value: type, label: JOB_TYPES[type] }))}
            onChange={(type) => change({ type })}
            error={errors.type}
          />
          <TextField
            label="Pay"
            placeholder="GHS 350 a day"
            value={draft.pay}
            onChange={(pay) => change({ pay })}
            maxLength={60}
            error={errors.pay}
          />
        </FieldRow>
        <DateField
          label="Last day to apply"
          value={draft.deadline}
          onChange={(day) => change({ deadline: endOfDay(day) })}
          min={new Date()}
          placeholder="Any time"
          isOptional={!start.deadline}
          error={errors.deadline}
        />
      </FormSection>
      <FormSection title="About it">
        <TextField
          label="What the work is"
          placeholder="Cover for two weekend days while our superintendent is away. Hours are 8 am to 6 pm with a one hour break."
          value={draft.about}
          onChange={(about) => change({ about })}
          isLong
          error={errors.about}
        />
        <TextField
          label="What you ask for"
          placeholder={"Registered with the Pharmacy Council\nTwo years in community pharmacy"}
          value={draft.requirements}
          onChange={(requirements) => change({ requirements })}
          isLong
          help="One on each line."
          error={errors.requirements}
        />
      </FormSection>
    </FormPage>
  );
}

const OTHER = "other";
const keyOf = (employer: Draft["employer"]) => (!employer ? null : employer.kind === "other" ? OTHER : `${employer.kind}:${employer.id}`);

/** Who is hiring and where. One's own facility brings its place along. */
function Hiring({ draft, employers, change, errors }: DraftForm) {
  const { employer } = draft;
  const isOther = employer?.kind === "other";
  const choose = (key: string) => {
    if (key === OTHER) return change({ employer: { kind: "other", name: "" } });
    const option = employers.find((one) => keyOf(one.employer) === key);
    if (!option) return;
    // A place somebody typed stays. One that came along with the last choice doesn't.
    const isOwnPlace = !!draft.place.trim() && !employers.some((one) => one.place === draft.place);
    change({ employer: option.employer, place: isOwnPlace ? draft.place : option.place });
  };
  return (
    <>
      <FieldRow>
        <SelectField
          label="Hiring for"
          value={keyOf(employer)}
          options={[
            ...employers.map((one) => ({ value: keyOf(one.employer) ?? "", label: one.name })),
            { value: OTHER, label: "Somewhere else" },
          ]}
          onChange={choose}
          error={isOther ? undefined : errors.employer}
        />
        <TextField
          label="Where"
          placeholder="East Legon, Accra"
          value={draft.place}
          onChange={(place) => change({ place })}
          error={errors.place}
        />
      </FieldRow>
      {isOther ? (
        <TextField
          label="Name of the employer"
          placeholder="Goldline Wholesale"
          value={employer.name}
          onChange={(name) => change({ employer: { kind: "other", name } })}
          help="It isn't registered on RxPharmily, so it shows without the green mark."
          error={errors.employer}
        />
      ) : null}
    </>
  );
}
