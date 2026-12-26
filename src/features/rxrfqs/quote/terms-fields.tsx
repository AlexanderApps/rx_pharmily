import { useCodes } from "@/features/reference-data/api";
import { FieldRow, FormSection } from "@/shared/layout/form-page";
import { DateField } from "@/shared/ui/date-field";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { PAYMENTS } from "./quote-draft";
import type { QuoteForm } from "./use-quote";

/** Beside the items on a PC, and on the last page of a phone. */
export function TermsFields({ form }: { form: QuoteForm }) {
  const { draft, change, errors, facilities, request } = form;
  const codes = useCodes("incoterms");
  const hasCode = !draft.incoterms || codes.some((code) => code.value === draft.incoterms);
  return (
    <FormSection title="Terms">
      <SelectField
        label="From facility"
        value={draft.facilityId}
        options={facilities.map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(facilityId) => facilityId !== draft.facilityId && form.setFacility(facilityId)}
        error={errors.facility}
      />
      <FieldRow isRowOnPhone>
        <DateField
          label="Deliver by"
          value={new Date(draft.deliveryDate)}
          onChange={(day) => change({ deliveryDate: day.toISOString() })}
          min={new Date()}
          isShort
          error={errors.deliveryDate}
        />
        <DateField
          label="Valid until"
          value={new Date(draft.validUntil)}
          onChange={(day) => change({ validUntil: day.toISOString() })}
          min={new Date(request.deadline)}
          isShort
          error={errors.validUntil}
        />
      </FieldRow>
      <SelectField
        label="Payment"
        value={draft.payment || null}
        options={PAYMENTS.map((payment) => ({ value: payment, label: payment }))}
        onChange={(payment) => change({ payment })}
        error={errors.payment}
      />
      <SelectField
        label="Delivery terms"
        value={draft.incoterms}
        options={[
          { value: "", label: "Not set" },
          ...(hasCode ? [] : [{ value: draft.incoterms, label: draft.incoterms }]),
          ...codes,
        ]}
        onChange={(incoterms) => change({ incoterms })}
        isOptional
      />
      <TextField
        label="Note"
        placeholder="Delivery only on weekdays"
        value={draft.note}
        onChange={(note) => change({ note })}
        maxLength={500}
        isOptional
        isLong
      />
    </FormSection>
  );
}
