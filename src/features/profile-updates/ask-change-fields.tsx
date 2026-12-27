import { View } from "react-native";
import { useNames } from "@/features/reference-data/api";
import { AddPhoto } from "@/features/media/add-photo";
import { DocumentRow } from "@/features/media/document-row";
import { Banner } from "@/shared/ui/banner";
import { MultiSelectField } from "@/shared/ui/multi-select-field";
import type { Option } from "@/shared/ui/options";
import { SelectField } from "@/shared/ui/select-field";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { needsDocument, SEPARATOR, type CheckedField } from "./fields";
import type { AskChange } from "./use-ask-change";

export function AskChangeFields(form: AskChange) {
  const { fields, changes, documents, problems, store, removeDocument, isFree } = form;
  const isPhoneOnly = Object.keys(changes).length > 0 && !needsDocument(changes);
  if (isFree) return fields.map((field) => <OneField key={field.key} field={field} {...form} />);
  return (
    <>
      <Banner tone="blue" icon="information-outline" title="An admin checks this first" text="Nothing changes until then." isTall />
      {fields.map((field) => (
        <OneField key={field.key} field={field} {...form} />
      ))}
      {isPhoneOnly ? (
        <Text kind="help" tone="faint">
          A new phone number needs no document. You confirm it with a code afterwards.
        </Text>
      ) : (
        <View className="gap-2">
          <Text kind="label" tone="quiet">
            Something that shows it
          </Text>
          {documents.map(({ name, uri }) => (
            <DocumentRow
              key={uri}
              bucket="profile-update-documents"
              place={uri}
              title="Photo"
              note={name}
              onRemove={() => removeDocument(uri)}
            />
          ))}
          <AddPhoto label={documents.length ? "Add another photo" : "Add a photo, such as your new licence"} store={store} />
          {problems.document ? (
            <Text kind="help" tone="red" role="alert">
              {problems.document}
            </Text>
          ) : null}
        </View>
      )}
    </>
  );
}

const asOptions = (names: string[]): Option[] => names.map((name) => ({ value: name, label: name }));

function OneField({ field, now, values, changes, problems, change }: AskChange & { field: CheckedField }) {
  const { key, label, kind, options = [] } = field;
  const names = useNames(kind === "facilityTypes" ? "facility_types" : "regions", kind === "facilityTypes" || kind === "region");
  const value = values[key] ?? "";
  const nameOf = (one: string) => options.find((option) => option.value === one)?.label ?? one;
  const text = {
    label,
    error: problems[key],
    help: changes[key] === undefined ? undefined : `Now: ${nameOf(now[key] ?? "") || "nothing"}`,
  };
  if (kind === "choice" || kind === "region") {
    return (
      <SelectField
        {...text}
        value={value || null}
        options={kind === "region" ? asOptions(names) : options}
        onChange={(next) => change(key, next)}
      />
    );
  }
  if (kind === "facilityTypes") {
    return (
      <MultiSelectField
        {...text}
        values={value ? value.split(SEPARATOR) : []}
        options={names}
        onChange={(next) => change(key, [...next].sort().join(SEPARATOR))}
      />
    );
  }
  return (
    <TextField
      {...text}
      value={value}
      onChange={(next) => change(key, next)}
      inputMode={kind === "phone" ? "tel" : kind === "email" ? "email" : undefined}
      autoCapitalize={kind === "email" ? "none" : undefined}
    />
  );
}
