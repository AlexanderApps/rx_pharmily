import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import type { IconName } from "@/shared/ui/icon";
import { Icon } from "@/shared/ui/icon";
import { Tappable, type TapProps } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import type { SettingsPlace } from "./places";
import { SettingsNav } from "./settings-page";

export interface SettingsRecord {
  /** Tells them apart, so the next one starts at its top. */
  id: string;
  title: string;
  /** Under the title: "86 items, 2 Dec". */
  subtitle?: string;
  /** For a phone's header and the bar at its bottom. */
  phoneActions?: PageAction[];
  /** At the end of the title's line on a PC. */
  tools?: ReactNode;
  body: ReactNode;
}

interface SettingsListPageProps {
  at: SettingsPlace["id"];
  title: string;
  /** Under the title of a phone's list. */
  subtitle?: string;
  /** What the list holds, for screen readers. */
  listLabel: string;
  action?: PageAction;
  /** Above the list, such as which facility. */
  listHead?: ReactNode;
  list: ReactNode;
  /** One small line under the list: who sees these. */
  listNote: string;
  record: SettingsRecord | null;
  /** Loading, failed or nothing there, instead of the record on a PC and of the list on a phone. */
  state?: ReactNode;
  /** The address names one, so a phone shows it instead of the list. */
  isOnRecord: boolean;
  /** The list, to go back to from one of them. */
  listHref: Href;
}

/** A settings page about several things of the same kind, with the open one beside them on a PC. */
export function SettingsListPage(props: SettingsListPageProps) {
  const { at, title, subtitle, listLabel, action, listHead, list, listNote, record, state, isOnRecord, listHref } = props;
  const layout = useLayout();
  const note = (
    <Text kind="help" tone="faint">
      {listNote}
    </Text>
  );

  if (layout === "phone") {
    if (isOnRecord) {
      return (
        <Page
          title={record?.title ?? title}
          subtitle={record?.subtitle}
          back={{ label: title, href: listHref }}
          actions={record?.phoneActions}
        >
          {state ?? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4 pb-8">
              {record?.body}
            </ScrollView>
          )}
        </Page>
      );
    }
    return (
      <Page
        title={title}
        subtitle={subtitle}
        back={{ label: "Settings", href: "/settings" }}
        actions={action ? [action] : undefined}
      >
        <ScrollView contentContainerClassName="grow gap-4 p-4 pb-8">
          {listHead}
          {state ?? (
            <>
              {list}
              {note}
            </>
          )}
        </ScrollView>
      </Page>
    );
  }

  const column = (
    <>
      {listHead ? <View className="border-b border-line p-3">{listHead}</View> : null}
      {list}
      <View className="p-4">{note}</View>
    </>
  );
  const main = state ?? (
    <ScrollView key={record?.id} keyboardShouldPersistTaps="handled" className="flex-1" contentContainerClassName="p-6 pt-5">
      {record ? (
        <View className="w-full max-w-[1000px] gap-4">
          <View className="min-h-10 flex-row items-center gap-4">
            <View className="min-w-0 flex-1">
              <Text role="heading" aria-level={2} numberOfLines={2} className="!text-[20px] font-semibold !leading-7">
                {record.title}
              </Text>
              {record.subtitle ? <Text tone="faint">{record.subtitle}</Text> : null}
            </View>
            {record.tools}
          </View>
          {record.body}
        </View>
      ) : null}
    </ScrollView>
  );
  // Three columns don't fit on a tablet, so there the list stands on top of the open one.
  const isTablet = layout === "tablet";
  return (
    <Page title="Settings" actions={action ? [action] : undefined}>
      <View className="flex-1 flex-row">
        <SettingsNav at={at} />
        <View className={`min-w-0 flex-1 ${isTablet ? "" : "flex-row"}`}>
          <View
            role="region"
            aria-label={listLabel}
            className={`border-line bg-surface ${isTablet ? "max-h-[40%] border-b" : "w-[264px] border-r"}`}
          >
            <ScrollView>{column}</ScrollView>
          </View>
          <View role="region" aria-label={record?.title ?? title} className="min-h-0 min-w-0 flex-1">
            {main}
          </View>
        </View>
      </View>
    </Page>
  );
}

interface SettingsListRowProps extends TapProps {
  icon: IconName;
  title: string;
  note: string;
}

/** One of them: a row in a card on a phone, and a flat one with a line under it on a PC. */
export function SettingsListRow({ icon, title, note, isSelected, ...tap }: SettingsListRowProps) {
  return (
    <Tappable
      {...tap}
      isSelected={isSelected}
      className={`min-h-[60px] flex-row items-center gap-3 px-3.5 py-2.5 web:md:border-b web:md:border-line web:md:px-4 ${isSelected ? "bg-tint" : ""}`}
      tapClassName={isSelected ? "" : "hover:bg-sunken active:bg-sunken"}
    >
      <Icon name={icon} size={20} tone={isSelected ? "onTint" : "quiet"} />
      <View className="min-w-0 flex-1">
        <Text kind="strong" numberOfLines={1}>
          {title}
        </Text>
        <Text kind="help" tone={isSelected ? "quiet" : "faint"} numberOfLines={1}>
          {note}
        </Text>
      </View>
      <View className="web:md:hidden">
        <Icon name="chevron-right" size={20} tone="faint" />
      </View>
    </Tappable>
  );
}
