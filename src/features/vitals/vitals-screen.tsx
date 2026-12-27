import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { FormSection } from "@/shared/layout/form-page";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { DetailRows } from "@/shared/ui/detail-rows";
import { FilterSheet } from "@/shared/ui/filter-button";
import { RadioList } from "@/shared/ui/radio-list";
import { SelectField } from "@/shared/ui/select-field";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { dayInText, whenLabel } from "@/shared/utils/format-date";
import { MOST_READINGS, PERIODS, useLatest, useReading, useReadings, type Period } from "./api";
import { besideText, fullText, KINDS, kindOf, shortText, type Reading, type VitalType } from "./kinds";
import { ReadingDialog } from "./reading-form";
import { SavePdfSheet } from "./save-pdf-sheet";
import { useDeleteReading } from "./use-delete-reading";
import { ChartKey, VitalsChart } from "./vitals-chart";

type Params = {
  type?: string;
  /** The dialog for a new one is open, on a PC. */
  add?: string;
  /** Or for this one. */
  edit?: string;
};

const WHAT_IT_IS = "RxVitals keeps what you measure. It doesn't say what a number means: a doctor or pharmacist does.";
const WHO_SEES = "Only you can see your readings. Not your facility, not the admins.";

/** Lists that can be long show this many first. */
const AT_ONCE = 30;

export function VitalsScreen() {
  return (
    <FeatureGate feature="RxVital" title="RxVitals">
      <Vitals />
    </FeatureGate>
  );
}

function Vitals() {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const me = useMe();
  const { type: asked, add: isAdding, edit } = useLocalSearchParams<Params>();
  const kind = KINDS.find((one) => one.type === asked) ?? KINDS[0];
  const [period, setPeriod] = useState<Period>("30");
  const [open, setOpen] = useState<"period" | "pdf" | null>(null);
  const close = () => setOpen(null);
  const { data: latest } = useLatest(me.id);
  const { data: edited } = useReading(me.id, isPhone ? undefined : edit);

  const periodLabel = PERIODS.find(({ value }) => value === period)?.label ?? "";
  const hasSome = !!latest && Object.values(latest).some(Boolean);
  const add = () =>
    isPhone ? router.push(`/vitals/add?type=${kind.type}` as Href) : router.setParams({ type: kind.type, add: "1", edit: undefined });
  const actions: PageAction[] = [
    ...(isPhone && hasSome
      ? [{ label: "How far back", icon: "calendar-range", kind: "icon", onPress: () => setOpen("period") } as const]
      : []),
    ...(hasSome ? [{ label: "Save as PDF", icon: "file-pdf-box", kind: isPhone ? "icon" : "outline", hasIcon: true, onPress: () => setOpen("pdf") } as const] : []),
    { label: "Add reading", icon: "plus", hasIcon: true, kind: "main", onPhone: "bar", onPress: add },
  ];

  const tabs = (
    <ViewTabs
      label="What was measured"
      views={KINDS.map(({ type, label }) => ({ value: type, label }))}
      value={kind.type}
      onChange={(type) => router.setParams({ type })}
      isTight={layout === "tablet"}
    />
  );
  const readings = <Readings key={`${kind.type} ${period}`} type={kind.type} period={period} periodLabel={periodLabel} onAdd={add} />;
  const lastMeasured = (
    <FormSection title="Last measured">
      <DetailRows
        details={KINDS.map(({ type, label }) => {
          const reading = latest?.[type];
          return { label, value: reading ? `${shortText(reading)}, ${dayInText(reading.at)}` : latest ? "None yet" : " " };
        })}
      />
    </FormSection>
  );

  return (
    <Page title="RxVitals" subtitle={isPhone ? "Only you can see these" : undefined} actions={actions}>
      <ScrollView contentContainerClassName="gap-3 p-4 pt-3.5 web:md:gap-4 web:md:p-6 web:md:pt-5">
        {isPhone ? (
          <View className="-mx-4">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="px-4">
              {tabs}
            </ScrollView>
          </View>
        ) : (
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">{tabs}</View>
            <View className="w-[170px]">
              <SelectField label="How far back" isLabelHidden options={PERIODS} value={period} onChange={setPeriod} />
            </View>
          </View>
        )}
        {layout === "phone" ? (
          <>
            {readings}
            <Banner tone="grey" icon="information-outline" text={WHAT_IT_IS} />
            {hasSome ? lastMeasured : null}
            <Text kind="help" tone="faint">
              {WHO_SEES}
            </Text>
          </>
        ) : (
          <View className={`gap-4 ${layout === "tablet" ? "" : "flex-row items-start"}`}>
            <View className={`gap-4 ${layout === "tablet" ? "" : "min-w-0 flex-1"}`}>{readings}</View>
            <View className={`gap-4 ${layout === "tablet" ? "" : "w-[280px]"}`}>
              <Banner tone="blue" icon="information-outline" text={WHAT_IT_IS} />
              {lastMeasured}
              {hasSome ? (
                <FormSection title="Going to a doctor?">
                  <Text kind="help" tone="faint">
                    Save a PDF with the readings you choose, and show or send it.
                  </Text>
                </FormSection>
              ) : null}
              <Text kind="help" tone="faint" className="px-1">
                {WHO_SEES}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
      {isPhone ? (
        <FilterSheet
          isOpen={open === "period"}
          onClose={close}
          onClear={() => setPeriod("30")}
          body={<RadioList label="How far back" options={PERIODS} value={period} onChange={setPeriod} />}
        />
      ) : (
        <ReadingDialog
          key={isAdding ? "new" : (edited?.id ?? "closed")}
          type={kind.type}
          reading={edit ? edited : undefined}
          isOpen={!!isAdding || (!!edit && !!edited)}
          onClose={() => router.setParams({ add: undefined, edit: undefined })}
        />
      )}
      <SavePdfSheet key={open === "pdf" ? `pdf ${period}` : "no pdf"} period={period} isOpen={open === "pdf"} onClose={close} />
    </Page>
  );
}

interface ReadingsProps {
  type: VitalType;
  period: Period;
  periodLabel: string;
  onAdd: () => void;
}

/** The chart of one kind, and the readings it is made of. */
function Readings({ type, period, periodLabel, onAdd }: ReadingsProps) {
  const isPhone = useLayout() === "phone";
  const { id: userId } = useMe();
  const { data: readings, error, refetch } = useReadings(userId, type, period);
  const [count, setCount] = useState(AT_ONCE);
  const kind = kindOf(type);
  if (!readings) return error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RowsSkeleton />;
  if (!readings.length) {
    return (
      <View className="py-6">
        <StateView
          icon={kind.icon}
          tone="blue"
          title={`No ${kind.label.toLowerCase()} here yet`}
          text={period === "all" ? "Add what you measured, and see how it goes over time." : `Nothing in this time: ${periodLabel.toLowerCase()}.`}
          // A phone has the button at the bottom already.
          action={isPhone ? undefined : { label: "Add reading", onPress: onAdd }}
        />
      </View>
    );
  }
  const unit = readings[0].unit;
  const title = `${kind.label}${unit === "a minute" ? " " : ", "}${unit}`;
  const names = kind.numbers;
  const left = readings.length - count;
  return (
    <>
      <View className="gap-2.5 rounded-2xl border border-line bg-card p-3.5 web:md:rounded-xl web:md:bg-surface web:md:px-[18px] web:md:py-4">
        <View className="flex-row items-center gap-3">
          <Text kind="strong" role="heading" aria-level={2} className="mr-auto shrink">
            {isPhone ? periodLabel : title}
          </Text>
          <ChartKey names={names} />
        </View>
        <VitalsChart title={title} readings={readings} names={names} />
      </View>
      {isPhone ? (
        <ReadingRows readings={readings.slice(0, count)} type={type} />
      ) : (
        <ReadingTable readings={readings.slice(0, count)} type={type} />
      )}
      {left > 0 ? (
        <View className="flex-row justify-center">
          <Button kind="outline" label={`Show ${Math.min(left, AT_ONCE)} more of ${left.toLocaleString("en")}`} onPress={() => setCount(count + AT_ONCE)} />
        </View>
      ) : readings.length >= MOST_READINGS ? (
        <Text kind="help" tone="faint" className="text-center">
          These are the newest {MOST_READINGS.toLocaleString("en")}. Choose a shorter time to see others.
        </Text>
      ) : null}
    </>
  );
}

function ReadingTable({ readings, type }: { readings: Reading[]; type: VitalType }) {
  const remove = useDeleteReading();
  const beside = type === "blood_pressure" ? "Pulse" : type === "blood_glucose" ? "Measured" : null;
  const columns: Column<Reading>[] = [
    { key: "when", label: "When", grow: 5, render: ({ at }) => <Text className="tabular-nums">{whenLabel(at)}</Text> },
    {
      key: "reading",
      label: kindOf(type).label,
      grow: 4,
      render: (reading) => (
        <Text kind="strong" className="tabular-nums">
          {fullText(reading)}
        </Text>
      ),
    },
    ...(beside ? [{ key: "beside", label: beside, grow: 3.5, render: (reading: Reading) => <Text>{besideText(reading) || "–"}</Text> }] : []),
    { key: "note", label: "Note", grow: 6, render: ({ note }) => <Text numberOfLines={2}>{note || "–"}</Text> },
  ];
  return (
    <DataTable
      label="Readings"
      rows={readings}
      keyOf={(reading) => reading.id}
      nameOf={(reading) => `${fullText(reading)}, ${whenLabel(reading.at)}`}
      columns={columns}
      card={() => null}
      menuOf={(reading) => [
        { label: "Change", icon: "pencil-outline", onPress: () => router.setParams({ type, edit: reading.id, add: undefined }) },
        { label: "Delete", icon: "trash-can-outline", isDanger: true, onPress: () => void remove(reading) },
      ]}
    />
  );
}

/** Pressing one opens it, to change or delete it. */
function ReadingRows({ readings, type }: { readings: Reading[]; type: VitalType }) {
  return (
    <View role="list" aria-label="Readings" className="overflow-hidden rounded-2xl border border-line bg-card">
      {readings.map((reading, index) => (
        <View key={reading.id}>
          {index ? <View className="mx-3.5 h-px bg-line" /> : null}
          <Pressable
            role="link"
            aria-label={`Change ${fullText(reading)}, ${whenLabel(reading.at)}`}
            onPress={() => router.push(`/vitals/add?type=${type}&id=${reading.id}` as Href)}
            className="min-h-[60px] flex-row items-center gap-3 px-3.5 py-2 active:bg-sunken"
          >
            <View className="min-w-0 flex-1">
              <Text kind="bare" className="text-[16px] font-semibold leading-[22px] tabular-nums">
                {fullText(reading)}
              </Text>
              <Text kind="help" tone="faint" numberOfLines={2}>
                {[whenLabel(reading.at), reading.note].filter(Boolean).join(", ")}
              </Text>
            </View>
            <Text tone="quiet" className="tabular-nums">
              {type === "blood_pressure" && reading.pulse !== null ? `${reading.pulse} pulse` : besideText(reading)}
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

