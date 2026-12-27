import { View } from "react-native";
import { useNames } from "@/features/reference-data/api";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { choicesOf, formChoices, type MedicineDraft } from "./medicine";

interface MedicineFieldsProps {
  draft: MedicineDraft;
  onChange: (values: Partial<MedicineDraft>) => void;
  errors: Partial<Record<keyof MedicineDraft, string>>;
}

/** Everything the formulary keeps about a medicine. */
export function MedicineFields({ draft, onChange, errors }: MedicineFieldsProps) {
  const groups = choicesOf(useNames("medication_categories"), draft.group);
  const units = choicesOf(useNames("units_of_measurement"), draft.unit);
  return (
    <View className="gap-4">
      <TextField label="Name" value={draft.name} onChange={(name) => onChange({ name })} error={errors.name} maxLength={160} />
      <View className="flex-row gap-3">
        <View className="min-w-0 flex-1">
          <TextField label="Active ingredient" value={draft.ingredient} onChange={(ingredient) => onChange({ ingredient })} maxLength={160} />
        </View>
        <View className="min-w-0 flex-1">
          <TextField label="Strength" value={draft.strength} onChange={(strength) => onChange({ strength })} maxLength={60} />
        </View>
      </View>
      <View className="flex-row gap-3">
        <View className="min-w-0 flex-1">
          <SelectField label="Form" {...formChoices(draft.form)} onChange={(form) => onChange({ form })} />
        </View>
        <View className="min-w-0 flex-1">
          <SelectField label="Group" {...groups} onChange={(group) => onChange({ group })} />
        </View>
      </View>
      <View className="flex-row gap-3">
        <View className="min-w-0 flex-1">
          <SelectField label="Unit" {...units} onChange={(unit) => onChange({ unit })} />
        </View>
        <View className="min-w-0 flex-1">
          <TextField
            label="How many in it"
            value={draft.pack}
            onChange={(pack) => onChange({ pack })}
            error={errors.pack}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={6}
          />
        </View>
      </View>
      <TextField
        label="ATC code"
        isOptional
        value={draft.atc}
        onChange={(atc) => onChange({ atc })}
        autoCapitalize="characters"
        maxLength={12}
      />
    </View>
  );
}
