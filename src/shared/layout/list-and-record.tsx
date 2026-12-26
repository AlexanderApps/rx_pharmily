import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { IconButton } from "@/shared/ui/icon-button";
import { StateView, type StateViewProps } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { Page } from "./page";
import type { PageAction, PageInfo } from "./page-info";
import { useLayout } from "./use-layout";

export interface RecordView {
  /** "RFQ-0240" */
  code: string;
  title: string;
  /** Who and where: "Ridgeview Pharmacy, East Legon". */
  place?: string;
  /** Under the code on a phone: "Posted 2 hours ago". */
  when?: string;
  actions?: PageAction[];
  body: ReactNode;
  /** The facts beside it on a wide screen, and above it everywhere else. */
  aside?: ReactNode;
}

interface ListAndRecordProps {
  /** The list's own page. A PC keeps its title while a record is open beside it. */
  page: PageInfo;
  /** What the list holds, for screen readers: "Requests". */
  listLabel: string;
  /** Tabs and search. They stay in place while the list scrolls. */
  listHeader?: ReactNode;
  list: ReactNode;
  record: RecordView | null;
  /** Loading or failed, in place of the record. */
  recordState?: ReactNode;
  /** The address names a record, so a phone shows it instead of the list. */
  isOnRecord: boolean;
  /** On a PC, before one is picked. */
  nothingPicked: StateViewProps;
}

/** A list with the open record beside it on a PC. On a phone they are two screens. */
export function ListAndRecord(props: ListAndRecordProps) {
  const layout = useLayout();
  const { page, listLabel, listHeader, list, record, recordState, isOnRecord, nothingPicked } = props;

  if (layout === "phone") {
    if (!isOnRecord) {
      return (
        <Page {...page}>
          {listHeader ? <View className="gap-3 px-4 py-3">{listHeader}</View> : <View className="h-3" />}
          {list}
        </Page>
      );
    }
    return (
      <Page
        title={record?.code ?? page.title}
        subtitle={record?.when}
        back={{ label: page.title, href: page.back?.href ?? "/" }}
        actions={record?.actions}
      >
        {recordState ??
          (record ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4 pb-6">
              <View>
                <Text kind="section" role="heading" className="!text-[17px]">
                  {record.title}
                </Text>
                {record.place ? <Text tone="faint">{record.place}</Text> : null}
              </View>
              {record.aside}
              {record.body}
            </ScrollView>
          ) : null)}
      </Page>
    );
  }

  const main = record?.actions?.filter(isMain) ?? [];
  const own = (page.actions ?? []).map((action) =>
    // One blue button per page, and the open record's comes first.
    main.length && action.kind === "main" ? { ...action, kind: "outline" as const } : action,
  );
  const hasAside = layout !== "tablet" && !!record?.aside && !recordState;

  return (
    <Page {...page} actions={[...own, ...main]}>
      <View className="flex-1 flex-row bg-surface">
        <View
          role="region"
          aria-label={listLabel}
          className={`border-r border-line ${layout === "tablet" ? "w-[300px]" : "w-[356px]"}`}
        >
          {listHeader ? <View className="gap-3 border-b border-line p-3">{listHeader}</View> : null}
          {list}
        </View>
        <View role="region" aria-label={record?.title ?? "Record"} className="min-w-0 flex-1">
          {recordState ??
            (record ? (
              <ScrollView key={record.code} contentContainerClassName="gap-4 p-6 pt-5">
                <RecordHead record={record} />
                {hasAside ? null : record.aside}
                {record.body}
              </ScrollView>
            ) : (
              <StateView {...nothingPicked} />
            ))}
        </View>
        {hasAside ? (
          <View role="complementary" aria-label="Details" className="w-[280px] border-l border-line">
            <ScrollView key={record.code} contentContainerClassName="gap-4 p-5">
              {record.aside}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Page>
  );
}

const isMain = (action: PageAction) => action.kind === "main" || action.kind === "danger";

/** On a PC the small buttons stand with the record, and its main one in the top bar. */
function RecordHead({ record }: { record: RecordView }) {
  const { code, title, place, actions = [] } = record;
  return (
    <View className="flex-row items-start gap-2">
      <View className="min-w-0 flex-1">
        <Text kind="help" tone="faint">
          {[code, place].filter(Boolean).join(" · ")}
        </Text>
        <Text kind="title" role="heading" aria-level={2}>
          {title}
        </Text>
      </View>
      {actions
        .filter((action) => !isMain(action))
        .map(({ label, icon, onPress, isOn }) => (
          <IconButton key={label} icon={icon} label={label} onPress={onPress} isOn={isOn} />
        ))}
    </View>
  );
}
