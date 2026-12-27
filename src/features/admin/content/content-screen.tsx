import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { BrowseAndPanel } from "@/shared/layout/browse-and-panel";
import { useLayout } from "@/shared/layout/use-layout";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { ListRow } from "@/shared/ui/list-row";
import { FilterSheet } from "@/shared/ui/filter-button";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { RadioList } from "@/shared/ui/radio-list";
import { SearchField } from "@/shared/ui/search-field";
import { SelectField } from "@/shared/ui/select-field";
import type { StateViewProps } from "@/shared/ui/state-view";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { whenLabel } from "@/shared/utils/format-date";
import { ADMIN_HUB } from "../pages";
import { CONTENT_TYPES, contentKeys, contentType, fetchContent, KINDS, SHOWN_WORDS, type ContentItem, type ContentType, type Shown } from "./api";
import { useContentPanel } from "./use-content-panel";

type Params = { id?: string; type?: string };
type Choice = Shown | "all";

const hrefOf = ({ type, id }: Pick<ContentItem, "type" | "id">) => `/admin/content?type=${type}&id=${id}` as Href;

const COLUMNS: Column<ContentItem>[] = [
  {
    key: "title",
    label: "What",
    grow: 5,
    render: ({ title, note }) => (
      <>
        <Text kind="strong" numberOfLines={2}>
          {title}
        </Text>
        <Text kind="help" tone="faint" numberOfLines={1}>
          {note}
        </Text>
      </>
    ),
  },
  { key: "from", label: "From", grow: 2, render: ({ from }) => from },
  { key: "when", label: "When", grow: 1.6, render: ({ createdAt }) => whenLabel(createdAt) },
  { key: "now", label: "Now", width: 104, render: ({ shown }) => <Tag {...SHOWN_WORDS[shown]} /> },
];

/** Everything people post, to hide or remove what breaks the rules. */
export function ContentScreen() {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const { id, type: typed } = useLocalSearchParams<Params>();
  const type: ContentType = contentType(typed) ?? "post";
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<Choice>("all");
  const [isFiltering, setIsFiltering] = useState(false);
  const search = useDebounced(text.trim(), 300);
  // Only posts can be hidden for a while.
  const shown = choice === "all" || (choice === "hidden" && type !== "post") ? null : choice;
  const list = usePagedList(contentKeys.list(type, search, shown), (cursor, signal) => fetchContent(type, search, shown, cursor, signal));
  const panel = useContentPanel(type, id);

  const choices: { value: Choice; label: string }[] = [
    { value: "all", label: "All" },
    { value: "shown", label: "Shown" },
    ...(type === "post" ? [{ value: "hidden", label: "Hidden" } as const] : []),
    { value: "removed", label: "Removed" },
  ];
  const empty: StateViewProps =
    search || shown
      ? { icon: "filter-remove-outline", title: "Nothing found", text: "Try fewer words, or show all of them." }
      : { icon: "forum-outline", title: "Nothing here yet", text: "What people post shows here." };
  const columns = COLUMNS.filter(({ key }) => !(panel && key === "when") && !(layout === "tablet" && key === "from"));
  return (
    <BrowseAndPanel
      page={{
        title: "Posts and listings",
        back: isPhone && id ? { label: "Posts and listings", href: `/admin/content?type=${type}` as Href } : ADMIN_HUB,
        actions: isPhone ? [{ label: "Filter", icon: "filter-variant", kind: "icon", isOn: !!shown, onPress: () => setIsFiltering(true) }] : undefined,
      }}
      search={<SearchField label="Search words, a code or a name" value={text} onChange={setText} />}
      tools={
        <View className="w-[170px]">
          <SelectField<Choice> label="Show" isLabelInside options={choices} value={shown ?? "all"} onChange={setChoice} />
        </View>
      }
      views={{
        options: CONTENT_TYPES.map((value) => ({ value, label: KINDS[value].tab })),
        value: type,
        onChange: (value) => router.setParams({ type: value, id: undefined }),
      }}
      panel={panel}
      onClosePanel={() => router.setParams({ id: undefined })}
    >
      {isPhone ? (
        <PagedListView
          list={list}
          keyOf={(item) => item.id}
          empty={empty}
          renderItem={(item) => (
            <ListRow
              top={`${item.from} · ${whenLabel(item.createdAt)}`}
              title={item.title}
              note={item.note}
              tag={<Tag {...SHOWN_WORDS[item.shown]} />}
              href={hrefOf(item)}
            />
          )}
        />
      ) : (
        // One table, so its headings stay in view while the rows go by.
        <PagedListView
          list={{ ...list, items: list.items.length ? [list.items] : [] }}
          keyOf={() => "table"}
          count={list.items.length}
          empty={empty}
          renderItem={(items) => (
            <DataTable
              label={KINDS[type].tab}
              rows={items}
              keyOf={(item) => item.id}
              nameOf={(item) => item.title}
              columns={columns}
              card={() => null}
              hrefOf={hrefOf}
              openKey={id}
            />
          )}
        />
      )}
      {isPhone ? (
        <FilterSheet
          isOpen={isFiltering}
          onClose={() => setIsFiltering(false)}
          onClear={() => setChoice("all")}
          body={<RadioList<Choice> label="Show" options={choices} value={shown ?? "all"} onChange={setChoice} />}
        />
      ) : null}
    </BrowseAndPanel>
  );
}
