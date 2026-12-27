import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { FollowScroll } from "@/shared/ui/follow-scroll";
import { IconButton } from "@/shared/ui/icon-button";
import { MenuButton } from "@/shared/ui/menu-button";
import { StateView, type StateViewProps } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { Page } from "./page";
import { PhoneFoot } from "./phone-bar";
import { actionsFor, toMenuItem, type PageAction, type PageInfo } from "./page-info";
import { useLayout } from "./use-layout";

export interface RecordView {
  /** Tells records apart, for one without a code. */
  id?: string;
  /** Whose it is, before the title. */
  picture?: ReactNode;
  /** "RFQ-0240". Without one, a phone shows the title at the top instead. */
  code?: string;
  title: string;
  /** Who and where: "Ridgeview Pharmacy, East Legon". */
  place?: string;
  /** Under the code on a phone: "Posted 2 hours ago". */
  when?: string;
  /** A tag beside the title. */
  status?: ReactNode;
  actions?: PageAction[];
  /** Where it stands, such as the time left. First on a phone, and above the facts on a PC. */
  note?: ReactNode;
  /** What matters most, before the facts and the rest: the quotes someone received. */
  lead?: ReactNode;
  body: ReactNode;
  /** The facts beside it on a wide screen, and above it everywhere else. */
  aside?: ReactNode;
  /** Always in view under the body, such as a field for a message. The body then starts at its end. */
  foot?: ReactNode;
  /** Goes to the end of the body when it changes, such as how many messages there are. */
  followKey?: number;
  /** Something to look at, such as a photo of a document. It fills the middle, and the rest stands beside it. */
  stage?: ReactNode;
  /** What someone has to decide: the note they write, and the buttons. The buttons are always in view, the note where there is room. */
  decision?: { note?: ReactNode; buttons: ReactNode };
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
          {listHeader ? <View className="gap-3 px-4 py-3">{listHeader}</View> : null}
          {list}
        </Page>
      );
    }
    return (
      <Page
        title={record?.code ?? record?.title ?? page.title}
        subtitle={record?.when}
        back={{ label: page.title, href: page.back?.href ?? "/" }}
        actions={record?.actions}
      >
        {recordState ??
          (record ? (
            <FollowScroll
              followKey={record.followKey}
              startsAtEnd={!!record.foot}
              keyboardShouldPersistTaps="handled"
              className="flex-1"
              contentContainerClassName="grow gap-4 p-4 pb-6"
            >
              {record.code ? (
                <View>
                  <Text kind="section" role="heading" className="!text-[17px]">
                    {record.title}
                  </Text>
                  {record.place ? <Text tone="faint">{record.place}</Text> : null}
                  {record.status ? <View className="flex-row pt-1.5">{record.status}</View> : null}
                </View>
              ) : record.picture ? (
                <View className="flex-row items-center gap-3.5">
                  {record.picture}
                  <View className="min-w-0 flex-1 gap-1">
                    <Text kind="strong">{record.place}</Text>
                    {record.status ? <View className="flex-row flex-wrap items-center gap-2">{record.status}</View> : null}
                  </View>
                </View>
              ) : record.status ? (
                <View className="flex-row">{record.status}</View>
              ) : null}
              {record.note}
              {record.stage}
              {record.lead}
              {record.aside}
              {record.body}
              {record.decision?.note}
            </FollowScroll>
          ) : null)}
        {record?.foot && !recordState ? <PhoneFoot>{record.foot}</PhoneFoot> : null}
        {record?.decision && !recordState ? <PhoneFoot>{record.decision.buttons}</PhoneFoot> : null}
      </Page>
    );
  }

  const main = actionsFor("pc", record?.actions).filter(isMain);
  const own = (page.actions ?? []).map((action) =>
    // One blue button per page, and the open record's comes first.
    main.length && action.kind === "main" ? { ...action, kind: "outline" as const } : action,
  );
  const isWide = layout !== "tablet";
  const isStaged = isWide && !!record?.stage && !recordState;
  const hasAside = isWide && !isStaged && !!record?.aside && !recordState;
  const decision = record?.decision && !recordState ? (
    <View className="gap-3 border-t border-line px-5 py-4">
      {hasAside ? record.decision.note : null}
      {record.decision.buttons}
    </View>
  ) : null;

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
            (isStaged ? record?.stage : record ? (
              <>
                {record.stage ? <View className="h-[42%] min-h-[240px] border-b border-line">{record.stage}</View> : null}
                <FollowScroll
                  key={record.id ?? record.code}
                  followKey={record.followKey}
                  startsAtEnd={!!record.foot}
                  className="flex-1"
                  contentContainerClassName="grow gap-4 p-6 pt-5"
                >
                  <RecordHead record={record} />
                  {hasAside ? null : record.note}
                  {record.lead}
                  {hasAside ? null : record.aside}
                  {record.body}
                  {hasAside ? null : record.decision?.note}
                </FollowScroll>
                {record.foot ? <View className="border-t border-line px-6 py-3">{record.foot}</View> : null}
                {hasAside ? null : decision}
              </>
            ) : (
              <StateView {...nothingPicked} />
            ))}
        </View>
        {hasAside ? (
          <View role="complementary" aria-label="Details" className={`border-l border-line ${decision ? "w-[330px]" : "w-[280px]"}`}>
            <ScrollView key={record.id ?? record.code} className="flex-1" contentContainerClassName="gap-4 p-5">
              {record.note}
              {record.aside}
            </ScrollView>
            {decision}
          </View>
        ) : null}
        {isStaged && record ? (
          <View role="complementary" aria-label={record.title} className="w-[320px] border-l border-line">
            <FollowScroll key={record.id ?? record.code} followKey={record.followKey} className="flex-1" contentContainerClassName="gap-4 p-5">
              <RecordHead record={record} />
              {record.note}
              {record.lead}
              {record.aside}
              {record.body}
              {record.decision?.note}
            </FollowScroll>
            {decision}
          </View>
        ) : null}
      </View>
    </Page>
  );
}

const isMain = (action: PageAction) => action.kind === "main" || action.kind === "danger";

/** On a PC the small buttons stand with the record, and its main one in the top bar. */
function RecordHead({ record }: { record: RecordView }) {
  const { picture, code, title, place, when, status } = record;
  const small = actionsFor("pc", record.actions).filter((action) => !isMain(action));
  const menu = small.filter((action) => action.kind === "menu");
  return (
    <View className={`flex-row gap-2 ${picture ? "items-center" : "items-start"}`}>
      {picture ? <View className="pr-1.5">{picture}</View> : null}
      <View className="min-w-0 flex-1">
        <Text kind="help" tone="faint">
          {[code, place, code ? null : when].filter(Boolean).join(" · ")}
        </Text>
        <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <Text kind="title" role="heading" aria-level={2}>
            {title}
          </Text>
          {status ? <View className="max-w-full shrink flex-row flex-wrap items-center gap-2 self-center">{status}</View> : null}
        </View>
      </View>
      {small
        .filter((action) => action.kind !== "menu")
        .map(({ label, icon, onPress, isOn }) => (
          <IconButton key={label} icon={icon} label={label} onPress={onPress} isOn={isOn} />
        ))}
      {menu.length ? <MenuButton label={code ?? title} items={menu.map(toMenuItem)} /> : null}
    </View>
  );
}
