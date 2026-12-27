import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { BrowseAndPanel, type Views } from "@/shared/layout/browse-and-panel";
import { useFrame } from "@/shared/layout/frame-context";
import { useLayout } from "@/shared/layout/use-layout";
import { AppTile } from "@/shared/ui/app-label";
import { Card } from "@/shared/ui/card";
import { DataTable, TwoLines, type Column } from "@/shared/ui/data-table";
import { FilterGroup } from "@/shared/ui/filter-group";
import { noMatch } from "@/shared/ui/list-head";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { RadioList } from "@/shared/ui/radio-list";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import {
  byMonth,
  fetchHistory,
  HISTORY_SECTIONS,
  historyKey,
  type HistoryApp,
  type HistoryEntry,
  type HistoryShow,
  type Month,
} from "./api";

const SHOWS: { value: HistoryShow; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "posted", label: "What I posted" },
  { value: "answered", label: "What I answered" },
];

/** What this person did, by month: a table on a PC and cards on a phone. */
export function HistoryScreen() {
  const me = useMe();
  const { links } = useFrame();
  const isPhone = useLayout() === "phone";
  const [show, setShow] = useState<HistoryShow>("all");
  const [chosen, setChosen] = useState<HistoryApp[]>([]);

  const sections = HISTORY_SECTIONS.filter((section) => me.features.includes(section.feature));
  const apps = sections.map((section) => section.app).filter((app) => !chosen.length || chosen.includes(app));
  const list = usePagedList(historyKey(me.id, apps, show), (cursor, signal) =>
    fetchHistory(me.id, apps, show, cursor, signal),
  );
  const clear = () => {
    setShow("all");
    setChosen([]);
  };

  // A phone has the sections as chips and the rest behind the filter button. A PC shows both in full.
  const views: Views = isPhone
    ? {
        options: [{ value: "all", label: "All" }, ...sections.map(({ app, label }) => ({ value: app, label }))],
        value: chosen[0] ?? "all",
        onChange: (app) => setChosen(sections.map((section) => section.app).filter((one) => one === app)),
      }
    : { options: SHOWS, value: show, onChange: (next) => setShow(SHOWS.find(({ value }) => value === next)?.value ?? "all") };
  const filters = isPhone
    ? {
        count: show === "all" ? 0 : 1,
        onClear: () => setShow("all"),
        body: <RadioList label="Show" options={SHOWS} value={show} onChange={setShow} />,
      }
    : {
        count: chosen.length,
        onClear: () => setChosen([]),
        body: (
          <FilterGroup
            label="Section"
            options={sections.map(({ label }) => label)}
            chosen={sections.filter(({ app }) => chosen.includes(app)).map(({ label }) => label)}
            onChange={(labels) => setChosen(sections.filter(({ label }) => labels.includes(label)).map(({ app }) => app))}
          />
        ),
      };

  return (
    <BrowseAndPanel
      page={{ title: "History", back: isPhone ? { label: "Account", href: links.account } : undefined }}
      views={views}
      filters={filters}
      panel={null}
      onClosePanel={nothing}
    >
      <PagedListView
        list={{ ...list, items: byMonth(list.items) }}
        count={list.items.length}
        keyOf={(month) => month.label}
        empty={
          show !== "all" || chosen.length
            ? noMatch("records", clear, "Try other sections, or show everything.")
            : {
                icon: "history",
                title: "Nothing here yet",
                text: "What you post, quote on, claim and apply for shows here, with how it went.",
              }
        }
        renderItem={(month) => <MonthOf month={month} />}
      />
    </BrowseAndPanel>
  );
}

const nothing = () => {};

function MonthOf({ month }: { month: Month }) {
  return (
    <View className="gap-2.5 pb-2 web:md:max-w-[1080px] web:md:gap-2 web:md:pb-5">
      <Text kind="strong" tone="quiet" role="heading" aria-level={2} className="web:md:!text-text">
        {month.label}
      </Text>
      <DataTable
        label={month.label}
        rows={month.entries}
        keyOf={(entry) => `${entry.app} ${entry.id}`}
        nameOf={(entry) => `${entry.did}, ${entry.title}`}
        columns={COLUMNS}
        card={(entry) => <EntryCard entry={entry} />}
        hrefOf={(entry) => entry.href}
      />
    </View>
  );
}

const COLUMNS: Column<HistoryEntry>[] = [
  { key: "date", label: "Date", width: 56, render: (entry) => <Quiet>{formatShortDate(entry.createdAt, entry.createdAt)}</Quiet> },
  {
    key: "what",
    label: "What you did",
    grow: 5,
    render: (entry) => (
      <View className="max-w-full flex-row items-center gap-3">
        <AppTile app={entry.app} size={36} />
        <View className="min-w-0 shrink">
          <TwoLines title={entry.title} note={entry.did} />
        </View>
      </View>
    ),
  },
  { key: "who", label: "With", grow: 3, render: (entry) => <Quiet>{entry.who}</Quiet> },
  {
    key: "amount",
    label: "Amount",
    width: 120,
    isEnd: true,
    render: (entry) => (
      <Text kind="strong" numberOfLines={1} className="tabular-nums">
        {entry.amount}
      </Text>
    ),
  },
  { key: "status", label: "How it went", width: 146, render: (entry) => <Tag {...entry.status} /> },
];

const Quiet = ({ children }: { children: string }) => (
  <Text tone="quiet" numberOfLines={1} className="max-w-full">
    {children}
  </Text>
);

function EntryCard({ entry }: { entry: HistoryEntry }) {
  const { app, did, title, who, amount, status, createdAt, href } = entry;
  return (
    <Card href={href} className="flex-row gap-3 p-3.5">
      <AppTile app={app} />
      <View className="min-w-0 flex-1">
        <View className="flex-row gap-2">
          <Text kind="help" tone="faint" numberOfLines={1} className="mr-auto shrink">
            {did}
          </Text>
          <Text kind="help" tone="faint">
            {formatShortDate(createdAt, createdAt)}
          </Text>
        </View>
        <Text kind="bare" numberOfLines={2} className="text-[16px] font-semibold leading-[22px]">
          {title}
        </Text>
        {who ? (
          <Text kind="help" tone="quiet" numberOfLines={1}>
            {who}
          </Text>
        ) : null}
        <View className="flex-row items-center gap-2 pt-1.5">
          <Tag {...status} />
          {amount ? (
            <Text kind="strong" className="ml-auto tabular-nums">
              {amount}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
