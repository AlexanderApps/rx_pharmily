import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { Button } from "@/shared/ui/button";
import { FilterGroup } from "@/shared/ui/filter-group";
import { RadioList } from "@/shared/ui/radio-list";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { printOrExportPdf } from "@/shared/utils/pdf";
import { MOST_READINGS, PERIODS, useReadings, type Period } from "./api";
import { KINDS, type VitalType } from "./kinds";
import { vitalsHtml } from "./vitals-pdf";

/** Which readings go in the PDF. All kinds, until some are ticked. */
export function SavePdfSheet({ period: start, isOpen, onClose }: { period: Period; isOpen: boolean; onClose: () => void }) {
  const me = useMe();
  const [period, setPeriod] = useState(start);
  const [types, setTypes] = useState<VitalType[]>([]);
  const { data: readings, error } = useReadings(me.id, null, period, isOpen);

  const countOf = (type: VitalType) => readings?.filter((reading) => reading.type === type).length ?? 0;
  const chosen = readings?.filter((reading) => !types.length || types.includes(reading.type)) ?? [];
  const save = async () => {
    const label = PERIODS.find(({ value }) => value === period)?.label ?? "";
    await printOrExportPdf(vitalsHtml(chosen, me.fullName, label), "RxVitals readings");
    onClose();
  };
  return (
    <Sheet
      title="Save as PDF"
      note="To show or send to a doctor or pharmacist."
      isOpen={isOpen}
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button
            isWide="phone"
            label={chosen.length ? `Save ${chosen.length.toLocaleString("en")} ${chosen.length === 1 ? "reading" : "readings"}` : "Save"}
            busyLabel="Making the PDF"
            isDisabled={!chosen.length}
            onPress={save}
          />
        </>
      }
    >
      <View className="gap-5 px-5 pb-2 pt-1">
        <RadioList label="From when" options={PERIODS} value={period} onChange={setPeriod} />
        <FilterGroup
          label="Which readings"
          options={KINDS.map((kind) => kind.label)}
          chosen={KINDS.filter((kind) => types.includes(kind.type)).map((kind) => kind.label)}
          onChange={(labels) => setTypes(KINDS.filter((kind) => labels.includes(kind.label)).map((kind) => kind.type))}
          countOf={(label) => countOf(KINDS.find((kind) => kind.label === label)?.type ?? "blood_pressure")}
        />
        <Text kind="help" tone={error ? "red" : "faint"}>
          {error
            ? toAppError(error).message
            : readings && !readings.length
              ? "Nothing was measured in this time."
              : (readings?.length ?? 0) >= MOST_READINGS
                ? `Only the newest ${MOST_READINGS.toLocaleString("en")} fit. Choose a shorter time for the rest.`
                : "None ticked means all of them."}
        </Text>
      </View>
    </Sheet>
  );
}
