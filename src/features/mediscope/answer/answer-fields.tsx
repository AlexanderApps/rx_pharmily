import { View } from "react-native";
import { FieldRow } from "@/shared/layout/form-page";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SelectField } from "@/shared/ui/select-field";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import type { AnswerForm } from "./use-answer";

/** The same questions on the phone's page and in the PC's dialog. */
export function AnswerFields({ form }: { form: AnswerForm }) {
  const { answer, facilities, change, errors } = form;
  return (
    <View className="gap-4 web:md:gap-3.5">
      <View className="gap-1.5">
        <Text kind="label" tone="quiet">
          How much do you have?
        </Text>
        <RadioCards
          label="How much do you have?"
          isRow
          options={[
            { value: "full", label: "All of it", help: "Everything they asked for" },
            { value: "partial", label: "Some of it", help: "Say how much in the note" },
          ]}
          value={answer.availability}
          onChange={(availability) => change({ availability })}
        />
        {errors.availability ? (
          <Text kind="help" tone="red" role="alert">
            {errors.availability}
          </Text>
        ) : null}
      </View>
      <FieldRow>
        <SelectField
          label="Where it is"
          value={answer.facilityId}
          options={facilities.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(facilityId) => change({ facilityId })}
          error={errors.facility}
        />
        <TextField
          label="Price"
          prefix={answer.currency}
          value={answer.price}
          onChange={(price) => change({ price })}
          inputMode="decimal"
          keyboardType="decimal-pad"
          error={errors.price}
        />
      </FieldRow>
      <TextField
        label="Note"
        placeholder="Expires August 2028. Open until 8 pm."
        value={answer.note}
        onChange={(note) => change({ note })}
        isOptional={answer.availability !== "partial"}
        isLong
        error={errors.note}
      />
    </View>
  );
}
