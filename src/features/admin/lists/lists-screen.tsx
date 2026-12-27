import { useQueryClient } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { Icon } from "@/shared/ui/icon";
import { MenuButton, type MenuItem } from "@/shared/ui/menu-button";
import { RowGroup } from "@/shared/ui/row-group";
import { SearchField } from "@/shared/ui/search-field";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { ADMIN_HUB } from "../pages";
import { useAct } from "../use-act";
import { listHref, refreshPickers, removeItem, useListCounts, useListItems } from "./api";
import { ItemSheet } from "./item-sheet";
import { listNamed, LISTS, type ChoiceList, type ListItem } from "./lists";

const ALL = "/admin/lists" as Href;
const TITLE = "Lists to choose from";

/** /admin/lists shows the lists on a phone. /admin/lists/record is one of them, with the others beside it on a PC. */
export function ListsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { list: table } = useLocalSearchParams<{ list?: string }>();
  const list = listNamed(table);
  if (!isPhone && !isOnRecord) return <Redirect href={listHref()} />;
  if (isPhone && isOnRecord && !list) return <Redirect href={ALL} />;
  return isPhone && !isOnRecord ? <AllLists /> : <OneList key={list?.table} list={list ?? LISTS[0]} />;
}

function AllLists() {
  const counts = useListCounts();
  return (
    <Page title={TITLE} back={ADMIN_HUB}>
      <ScrollView contentContainerClassName="gap-3 p-4 pb-8">
        <View className="overflow-hidden rounded-2xl border border-line bg-card">
          <ListRows counts={counts} />
        </View>
        <Text kind="help" tone="faint">
          What people choose from when they fill in a form.
        </Text>
      </ScrollView>
    </Page>
  );
}

function ListRows({ counts, openTable }: { counts?: Record<string, number>; openTable?: string }) {
  return LISTS.map(({ table, title }, index) => {
    const isOpen = table === openTable;
    return (
      <Tappable
        key={table}
        href={listHref(table)}
        isSelected={isOpen}
        className={`min-h-[52px] flex-row items-center gap-1.5 px-3.5 web:md:min-h-[42px] web:md:border-b web:md:border-t-0 web:md:border-line web:md:px-4 ${index ? "border-t border-line" : ""} ${isOpen ? "bg-tint" : ""}`}
        tapClassName={isOpen ? "" : "hover:bg-sunken active:bg-sunken"}
      >
        <Text className="mr-auto shrink font-medium" tone={isOpen ? "onTint" : "text"}>
          {title}
        </Text>
        <Text kind="help" tone={isOpen ? "quiet" : "faint"} className="tabular-nums">
          {counts?.[table] ?? ""}
        </Text>
        <View className="web:md:hidden">
          <Icon name="chevron-right" size={20} tone="faint" />
        </View>
      </Tappable>
    );
  });
}

function OneList({ list }: { list: ChoiceList }) {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const client = useQueryClient();
  const act = useAct();
  const counts = useListCounts();
  const { data, error, refetch } = useListItems(list);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<ListItem | "new" | null>(null);
  const { title, note, one, columns, usedBy } = list;
  const [first] = columns;
  const wanted = text.trim().toLowerCase();
  const shown = data?.items.filter((item) => columns.some(({ key }) => item[key].toLowerCase().includes(wanted))) ?? [];
  const usesOf = (item: ListItem) => data?.uses.get(item[first.key]) ?? 0;
  const usedText = (item: ListItem) => {
    const uses = usesOf(item);
    return uses ? `${uses.toLocaleString("en")} ${uses === 1 ? usedBy.one : usedBy.many}` : "Nobody yet";
  };

  const takeOut = async (item: ListItem) => {
    const called = item[first.key];
    const isSure = await confirm({
      title: `Take out ${called}?`,
      message: usesOf(item) ? `Nobody can choose it any more. ${usedText(item)} that use it keep it.` : "Nobody can choose it any more.",
      confirmLabel: "Take out",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (isSure && (await act(() => removeItem(list, item.id), `${called} is out of the list`))) void refreshPickers(client);
  };
  const menuOf = (item: ListItem): MenuItem[] => [
    { label: "Change", icon: "pencil-outline", onPress: () => setEditing(item) },
    { label: "Take out", icon: "tray-remove", isDanger: true, onPress: () => void takeOut(item) },
  ];
  const add: PageAction = { label: `Add ${one}`, icon: "plus", hasIcon: true, kind: "main", onPress: () => setEditing("new") };
  const table: Column<ListItem>[] = [
    ...columns.map(
      ({ key, label, isLong }, index): Column<ListItem> => ({
        key,
        label,
        grow: isLong ? 4 : index ? 1.5 : 2.5,
        render: (item) =>
          index ? (
            item[key] || "–"
          ) : (
            <Text kind="strong" numberOfLines={2}>
              {item[key]}
            </Text>
          ),
      }),
    ),
    { key: "uses", label: "Used by", grow: 1.5, render: usedText },
  ];
  const search = <SearchField label={`Search ${title.toLowerCase()}`} value={text} onChange={setText} />;
  const found = !data ? (
    error ? (
      <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
    ) : (
      <RowsSkeleton />
    )
  ) : !shown.length ? (
    <Text tone="faint" className="py-4">
      {wanted ? "Nothing here has this name." : "Nothing is in this list yet."}
    </Text>
  ) : isPhone ? (
    <RowGroup>
      {shown.map((item) => (
        <View key={item.id} className="min-h-[60px] flex-row items-center gap-2 py-2">
          <View className="min-w-0 flex-1">
            <Text kind="strong">{item[first.key]}</Text>
            <Text kind="help" tone="faint" numberOfLines={2}>
              {[...columns.slice(1).map(({ key }) => item[key]), usedText(item)].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <MenuButton label={item[first.key]} items={menuOf(item)} />
        </View>
      ))}
    </RowGroup>
  ) : (
    <DataTable label={title} rows={shown} keyOf={({ id }) => id} nameOf={(item) => item[first.key]} columns={table} card={() => null} menuOf={menuOf} />
  );
  const foot = (
    <Text kind="help" tone="faint">
      Taking one out only stops new uses. What was saved with it keeps it.
    </Text>
  );
  const sheet = editing ? <ItemSheet list={list} item={editing === "new" ? null : editing} others={data?.items ?? []} onClose={() => setEditing(null)} /> : null;

  if (isPhone) {
    return (
      <Page title={title} subtitle={TITLE} back={{ label: TITLE, href: ALL }} actions={[add]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 p-4 pb-8">
          <Text tone="faint">{note}</Text>
          {search}
          {found}
          {foot}
        </ScrollView>
        {sheet}
      </Page>
    );
  }
  return (
    <Page title={TITLE} back={ADMIN_HUB} actions={[add]}>
      <View className="flex-1 flex-row">
        <ScrollView role="navigation" aria-label="Lists" className="max-w-[240px] shrink-0 grow-0 basis-[240px] border-r border-line bg-surface">
          <ListRows counts={counts} openTable={list.table} />
        </ScrollView>
        <ScrollView keyboardShouldPersistTaps="handled" className="min-w-0 flex-1" contentContainerClassName="gap-4 p-6">
          <View className="max-w-[1100px] flex-row flex-wrap items-center justify-between gap-3">
            <View className="min-w-0 shrink">
              <Text kind="section" role="heading" aria-level={2}>
                {title}
              </Text>
              <Text tone="faint">{note}</Text>
            </View>
            <View className="w-[260px]">{search}</View>
          </View>
          <View className="max-w-[1100px]">{found}</View>
          {foot}
        </ScrollView>
      </View>
      {sheet}
    </Page>
  );
}
