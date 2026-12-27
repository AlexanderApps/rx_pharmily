import type { Href } from "expo-router";
import { View } from "react-native";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { useLayout } from "@/shared/layout/use-layout";
import { Card } from "@/shared/ui/card";
import { PagedListView } from "@/shared/ui/paged-list-view";
import type { StateViewProps } from "@/shared/ui/state-view";
import { Cell, HeadCell, TableBox, TableHead, TableRow } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { fetchFormulary, formularyKeys, type FormularyItem } from "./api";

interface MedicineListProps {
  search: string;
  group: string;
  count?: number;
  onClear: () => void;
  /** Nothing for people who can't suggest one. */
  onSuggest?: () => void;
}

/** All medicines that fit: a table on a PC and cards on a phone. */
export function MedicineList({ search, group, count, onClear, onSuggest }: MedicineListProps) {
  const isPhone = useLayout() === "phone";
  const list = usePagedList(formularyKeys.items(search, group), (cursor: Parameters<typeof fetchFormulary>[2], signal) =>
    fetchFormulary(search, group, cursor, signal),
  );
  const clear = { label: "Clear all", kind: "outline", onPress: onClear } as const;
  const empty: StateViewProps =
    !search && !group
      ? { icon: "clipboard-plus-outline", title: "No medicines yet", text: "The admins keep this list." }
      : {
          icon: "filter-remove-outline",
          title: search ? `Nothing called “${search}”` : "Nothing in this group",
          text: onSuggest ? "Try fewer letters. If it isn't here, suggest it." : "Try fewer letters, or another group.",
          action: onSuggest && search ? { label: "Suggest it", onPress: onSuggest } : clear,
        };

  if (isPhone) {
    return <PagedListView list={list} keyOf={(item) => item.id} count={count} empty={empty} renderItem={(item) => <MedicineCard item={item} />} />;
  }
  // One table, so its headings stay in view while the rows go by.
  return (
    <PagedListView
      list={{ ...list, items: list.items.length ? [list.items] : [] }}
      keyOf={() => "table"}
      count={count ?? list.items.length}
      empty={empty}
      renderItem={(items) => <Medicines items={items} />}
      footer={
        onSuggest ? (
          <View className="flex-row items-center justify-center gap-1 pb-6">
            <Text tone="faint">{"Can't find it?"}</Text>
            <TextLink label="Suggest it" href={"/formulary?suggest=1" as Href} />
          </View>
        ) : undefined
      }
    />
  );
}

const COLUMNS: { key: keyof FormularyItem; label: string; grow: number }[] = [
  { key: "name", label: "Medicine", grow: 5 },
  { key: "ingredient", label: "Active ingredient", grow: 3.5 },
  { key: "strength", label: "Strength", grow: 2 },
  { key: "form", label: "Form", grow: 1.7 },
  { key: "unit", label: "Unit", grow: 1.7 },
  { key: "group", label: "Group", grow: 2 },
];

function Medicines({ items }: { items: FormularyItem[] }) {
  const layout = useLayout();
  // A tablet has room for the ones people tell medicines apart by.
  const columns = layout === "tablet" ? COLUMNS.filter(({ key }) => key !== "ingredient" && key !== "group") : COLUMNS;
  return (
    <TableBox label="Medicines">
      <TableHead>
        {columns.map(({ key, label, grow }) => (
          <HeadCell key={key} label={label} grow={grow} />
        ))}
      </TableHead>
      {items.map((item, index) => (
        <TableRow key={item.id} isLast={index === items.length - 1}>
          {columns.map(({ key, grow }) => (
            <Cell key={key} grow={grow}>
              {key === "name" ? (
                <Text kind="strong" numberOfLines={2}>
                  {item.name}
                </Text>
              ) : (
                item[key] || "–"
              )}
            </Cell>
          ))}
        </TableRow>
      ))}
    </TableBox>
  );
}

function MedicineCard({ item: { name, ingredient, strength, form, unit } }: { item: FormularyItem }) {
  // The strength is in most names already.
  const facts = [name.includes(strength) ? "" : strength, form, unit].filter(Boolean).join(", ");
  return (
    <Card>
      <Text kind="bare" className="text-[16px] font-semibold leading-[22px]">
        {name}
      </Text>
      {ingredient ? <Text tone="quiet">{ingredient}</Text> : null}
      {facts ? <Text tone="faint">{facts}</Text> : null}
    </Card>
  );
}
