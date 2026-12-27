import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { useLayout } from "@/shared/layout/use-layout";
import { Card } from "@/shared/ui/card";
import { DataTable, TwoLines, type Column } from "@/shared/ui/data-table";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { fetchMySuggestions, formularyKeys, type Suggestion } from "./api";

/** What this person asked to be added, and what became of it. */
export function SuggestionList({ onSuggest }: { onSuggest?: () => void }) {
  const isPhone = useLayout() === "phone";
  const { id: userId } = useMe();
  const list = usePagedList(formularyKeys.mine(userId), (cursor, signal) => fetchMySuggestions(userId, cursor, signal));
  return (
    <PagedListView
      list={{ ...list, items: list.items.length ? [list.items] : [] }}
      keyOf={() => "table"}
      count={list.items.length}
      empty={{
        icon: "clipboard-plus-outline",
        tone: "blue",
        title: "You haven't suggested any",
        text: onSuggest
          ? "Is a medicine missing? Suggest it, and an admin looks at it."
          : "Verified pharmacists and pharmacy support staff can suggest a medicine that is missing.",
        // A phone has the button at the bottom already.
        action: onSuggest && !isPhone ? { label: "Suggest a medicine", onPress: onSuggest } : undefined,
      }}
      renderItem={(items) => (
        <DataTable
          label="My suggestions"
          rows={items}
          keyOf={(one) => one.id}
          nameOf={(one) => one.name}
          columns={COLUMNS}
          card={(one) => <SuggestionCard suggestion={one} />}
        />
      )}
    />
  );
}

const COLUMNS: Column<Suggestion>[] = [
  { key: "name", label: "Medicine", grow: 4, render: ({ name, note }) => (note ? <TwoLines title={name} note={note} /> : <Text kind="strong">{name}</Text>) },
  { key: "sent", label: "Sent", width: 90, render: ({ createdAt }) => <Text>{formatShortDate(createdAt)}</Text> },
  { key: "status", label: "Status", width: 160, render: ({ status }) => <StatusTag of="suggestion" value={status} /> },
  { key: "happened", label: "What happened", grow: 4, render: ({ happened }) => <Text>{happened}</Text> },
];

function SuggestionCard({ suggestion: { name, createdAt, status, happened } }: { suggestion: Suggestion }) {
  return (
    <Card>
      <View className="flex-row items-center gap-2 pb-0.5">
        <Text kind="help" tone="faint" className="mr-auto">
          {formatShortDate(createdAt)}
        </Text>
        <StatusTag of="suggestion" value={status} />
      </View>
      <Text kind="bare" className="text-[16px] font-semibold leading-[22px]">
        {name}
      </Text>
      <Text tone="quiet">{happened}</Text>
    </Card>
  );
}
