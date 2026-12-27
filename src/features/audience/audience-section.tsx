import { useState } from "react";
import { View } from "react-native";
import { searchFacilities } from "@/features/facilities/api";
import { useNames } from "@/features/reference-data/api";
import { FormSection } from "@/shared/layout/form-page";
import { Button } from "@/shared/ui/button";
import { FilterGroup } from "@/shared/ui/filter-group";
import { IconButton } from "@/shared/ui/icon-button";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SearchPicker } from "@/shared/ui/search-picker";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { newId } from "@/shared/utils/new-id";
import type { AudienceRule, AudienceScope } from "./audience";

interface Audience {
  scope: AudienceScope;
  rules: AudienceRule[];
}

interface AudienceSectionProps extends Audience {
  onChange: (values: Partial<Audience>) => void;
  error?: string;
}

/** Everyone, or only some facilities. Beside the form on a PC. */
export function AudienceSection({ scope, rules, onChange, error }: AudienceSectionProps) {
  const [isChoosing, setIsChoosing] = useState(false);
  return (
    <FormSection title="Who can see it">
      <RadioCards
        label="Who can see it"
        value={scope}
        onChange={(next) => {
          onChange({ scope: next });
          if (next === "Restricted" && !rules.length) setIsChoosing(true);
        }}
        options={[
          { value: "All", label: "Everyone in the marketplace" },
          { value: "Restricted", label: "Only some facilities" },
        ]}
      />
      {scope === "Restricted" ? (
        <View className="items-start gap-2">
          {rules.length ? (
            <>
              <View className="flex-row flex-wrap gap-1.5">
                {rules.map((rule) => (
                  <View key={rule.id} className="rounded-md bg-sunken px-2 py-0.5">
                    <Text kind="small" tone="quiet" className="font-semibold">
                      {rule.value}
                    </Text>
                  </View>
                ))}
              </View>
              {rules.length > 1 ? (
                <Text kind="help" tone="faint">
                  A facility sees it when any one of these fits.
                </Text>
              ) : null}
            </>
          ) : (
            <Text kind="help" tone={error ? "red" : "faint"} role={error ? "alert" : undefined}>
              {error ?? "Nobody chosen yet."}
            </Text>
          )}
          <Button kind="tint" label={rules.length ? "Change who sees it" : "Choose who sees it"} onPress={() => setIsChoosing(true)} />
        </View>
      ) : null}
      {isChoosing ? (
        <ChooseWho rules={rules} onDone={(next) => onChange({ rules: next })} onClose={() => setIsChoosing(false)} />
      ) : null}
    </FormSection>
  );
}

interface ChooseWhoProps {
  rules: AudienceRule[];
  onDone: (rules: AudienceRule[]) => void;
  onClose: () => void;
}

function ChooseWho({ rules: start, onDone, onClose }: ChooseWhoProps) {
  const kinds = useNames("facility_types");
  const regions = useNames("regions");
  const [rules, setRules] = useState(start);
  const named = rules.filter((rule) => rule.type === "Specific Facility");

  const group = (label: string, type: "Facility Type" | "Region", options: string[]) => (
    <FilterGroup
      label={label}
      options={options}
      chosen={rules.filter((rule) => rule.type === type).map((rule) => rule.value)}
      onChange={(chosen) =>
        setRules([
          ...rules.filter((rule) => rule.type !== type || chosen.includes(rule.value)),
          ...chosen
            .filter((value) => !rules.some((rule) => rule.type === type && rule.value === value))
            .map((value) => ({ id: newId(), type, value, facilityId: null })),
        ])
      }
    />
  );

  return (
    <Sheet
      title="Who can see it"
      note="A facility sees it when any one of these fits."
      isOpen
      isTall
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button
            isWide="phone"
            label="Done"
            onPress={() => {
              onDone(rules);
              onClose();
            }}
          />
        </>
      }
    >
      <View className="gap-5 px-5 pb-2 pt-1">
        <View className="gap-1">
          <SearchPicker
            label="Facilities by name"
            placeholder="Search facility"
            value={null}
            onChange={(facility) => {
              if (!facility || named.some((rule) => rule.facilityId === facility.value)) return;
              setRules([
                ...rules,
                { id: newId(), type: "Specific Facility", value: facility.label, facilityId: facility.value },
              ]);
            }}
            search={searchFacilities}
            searchKey={["facilities"]}
          />
          {named.map((rule) => (
            <View key={rule.id} className="flex-row items-center gap-2">
              <Text className="min-w-0 flex-1">{rule.value}</Text>
              <IconButton
                icon="close"
                label={`Remove ${rule.value}`}
                onPress={() => setRules(rules.filter((one) => one.id !== rule.id))}
              />
            </View>
          ))}
        </View>
        {group("Kind of facility", "Facility Type", kinds)}
        {group("Region", "Region", regions)}
      </View>
    </Sheet>
  );
}
