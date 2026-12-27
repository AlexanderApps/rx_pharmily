import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { unitText } from "@/features/formulary/api";
import { useNames } from "@/features/reference-data/api";
import { confirm } from "@/shared/hooks/use-confirm";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { DataTable, type Column } from "@/shared/ui/data-table";
import { FilterSheet } from "@/shared/ui/filter-button";
import { MenuButton, type MenuItem } from "@/shared/ui/menu-button";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { RadioList } from "@/shared/ui/radio-list";
import { SearchField } from "@/shared/ui/search-field";
import { SelectField } from "@/shared/ui/select-field";
import type { StateViewProps } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { ADMIN_HUB } from "../pages";
import { useAct } from "../use-act";
import { fetchMedicines, formularyAdminKeys, putMedicineBack, refreshFormulary, takeMedicinesOut, useMedicineCount, type MedicineItem } from "./api";
import { FormularyTabs } from "./formulary-tabs";
import { MedicineSheet } from "./medicine-sheet";
import { MergeSheet } from "./merge-sheet";

type Kept = "in" | "out";

const KEPT: { value: Kept; label: string }[] = [
  { value: "in", label: "In use" },
  { value: "out", label: "Taken out" },
];

const COLUMNS: Column<MedicineItem>[] = [
  {
    key: "name",
    label: "Medicine",
    grow: 5,
    render: ({ name }) => (
      <Text kind="strong" numberOfLines={2}>
        {name}
      </Text>
    ),
  },
  { key: "ingredient", label: "Active ingredient", grow: 3.5, render: ({ ingredient }) => ingredient || "–" },
  { key: "strength", label: "Strength", grow: 2, render: ({ strength }) => strength || "–" },
  { key: "unit", label: "Unit", grow: 1.8, render: ({ unit, pack }) => unitText(unit, Number(pack)) || "–" },
  { key: "group", label: "Group", grow: 2, render: ({ group }) => group || "No group" },
];

/** Everything in the formulary, to add to, correct and tidy up. */
export function MedicinesScreen() {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isTablet = layout === "tablet";
  const me = useMe();
  const client = useQueryClient();
  const act = useAct();
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [kept, setKept] = useState<Kept>("in");
  const [chosen, setChosen] = useState<MedicineItem[]>([]);
  const [editing, setEditing] = useState<MedicineItem | "new" | null>(null);
  const [isMerging, setIsMerging] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const search = useDebounced(text.trim(), 300);
  const isOut = kept === "out";
  const count = useMedicineCount(search, group, isOut);
  const list = usePagedList(formularyAdminKeys.medicines(search, group, isOut), (cursor: Parameters<typeof fetchMedicines>[3], signal) =>
    fetchMedicines(search, group, isOut, cursor, signal),
  );
  const groups = [{ value: "", label: "All" }, ...useNames("medication_categories").map((name) => ({ value: name, label: name }))];
  const found = count === undefined ? "" : `${count.toLocaleString("en")} ${count === 1 ? "medicine" : "medicines"}`;

  const takeOut = async (medicines: MedicineItem[]) => {
    const [one] = medicines;
    const what = medicines.length === 1 ? one.name : `${medicines.length} medicines`;
    const isSure = await confirm({
      title: `Take ${what} out?`,
      message: "Nobody can choose it any more. Requests and quotes that use it keep it, and you can put it back.",
      confirmLabel: "Take out",
      destructive: true,
    });
    if (!isSure) return;
    const isSaved = await act(() => takeMedicinesOut(medicines.map(({ id }) => id), me.id), `${what} ${medicines.length === 1 ? "is" : "are"} out of the formulary`);
    if (!isSaved) return;
    setChosen([]);
    void refreshFormulary(client);
  };
  const putBack = async (medicine: MedicineItem) => {
    if (await act(() => putMedicineBack(medicine.id), `${medicine.name} is in the formulary again`)) void refreshFormulary(client);
  };
  const menuOf = (medicine: MedicineItem): MenuItem[] =>
    medicine.isOut
      ? [{ label: "Put it back", icon: "restore", onPress: () => void putBack(medicine) }]
      : [
          { label: "Change", icon: "pencil-outline", onPress: () => setEditing(medicine) },
          { label: "Take out", icon: "tray-remove", isDanger: true, onPress: () => void takeOut([medicine]) },
        ];
  const empty: StateViewProps =
    search || group
      ? { icon: "filter-remove-outline", title: "Nothing found", text: "Try fewer letters, or another group." }
      : isOut
        ? { icon: "archive-outline", title: "Nothing was taken out", text: "Medicines that nobody can choose any more show here." }
        : { icon: "clipboard-plus-outline", title: "No medicines yet", text: "Add the first one." };

  // What was chosen on another page or with another search counts too.
  const select = (keys: string[]) =>
    setChosen([
      ...chosen.filter(({ id }) => !list.items.some((item) => item.id === id)),
      ...list.items.filter(({ id }) => keys.includes(id)),
    ]);
  const searchField = <SearchField label="Search by name or active ingredient" value={text} onChange={setText} />;
  return (
    <Page
      title="Formulary"
      subtitle={isPhone && found ? found : undefined}
      back={ADMIN_HUB}
      actions={[
        ...(isPhone ? [{ label: "Filter", icon: "filter-variant", kind: "icon", isOn: !!group || isOut, onPress: () => setIsFiltering(true) } as const] : []),
        { label: "Add a medicine", icon: "plus", hasIcon: true, kind: "main", onPress: () => setEditing("new") },
      ]}
    >
      <View className="flex-1 web:md:gap-4 web:md:px-6 web:md:pt-5">
        {isPhone ? (
          <View className="gap-3 px-4 pb-3 pt-3.5">
            {searchField}
            <FormularyTabs value="medicines" />
          </View>
        ) : (
          <View className="min-h-[38px] flex-row flex-wrap items-center gap-3">
            <View className={isTablet ? "w-full" : "shrink-0"}>
              <FormularyTabs value="medicines" />
            </View>
            <View className="w-[320px] shrink">{searchField}</View>
            <View className="w-[190px] shrink">
              <SelectField label="Group" isLabelInside options={groups} value={group} onChange={setGroup} />
            </View>
            <View className="w-[160px] shrink">
              <SelectField<Kept>
                label="Show"
                isLabelInside
                options={KEPT}
                value={kept}
                onChange={(value) => {
                  setKept(value);
                  setChosen([]);
                }}
              />
            </View>
            {isTablet ? null : (
              <Text tone="faint" aria-live="polite" numberOfLines={1} className="ml-auto shrink-0 tabular-nums">
                {found}
              </Text>
            )}
          </View>
        )}
        {isPhone ? (
          <PagedListView
            list={list}
            keyOf={(item) => item.id}
            count={count}
            empty={empty}
            renderItem={(item) => <MedicineCard medicine={item} menu={menuOf(item)} />}
          />
        ) : (
          // One table, so its headings stay in view while the rows go by.
          <PagedListView
            list={{ ...list, items: list.items.length ? [list.items] : [] }}
            keyOf={() => "table"}
            count={count ?? list.items.length}
            empty={empty}
            renderItem={(items) => (
              <DataTable
                label="Medicines"
                rows={items}
                keyOf={({ id }) => id}
                nameOf={({ name }) => name}
                columns={isTablet ? COLUMNS.filter(({ key }) => key !== "ingredient" && key !== "group") : COLUMNS}
                card={() => null}
                menuOf={menuOf}
                selected={chosen.map(({ id }) => id)}
                onSelect={isOut ? undefined : select}
                selectedActions={
                  <>
                    {chosen.length > 1 ? (
                      <Button kind="outline" icon="call-merge" label="Are they the same? Put them together" onPress={() => setIsMerging(true)} />
                    ) : null}
                    <Button kind="danger" label="Take out" onPress={() => takeOut(chosen)} />
                  </>
                }
              />
            )}
          />
        )}
      </View>
      {isPhone ? (
        <FilterSheet
          isOpen={isFiltering}
          onClose={() => setIsFiltering(false)}
          onClear={() => {
            setGroup("");
            setKept("in");
          }}
          found={count}
          body={
            <>
              <RadioList<Kept> label="Show" options={KEPT} value={kept} onChange={setKept} />
              <RadioList label="Group" options={groups} value={group} onChange={setGroup} />
            </>
          }
        />
      ) : null}
      {editing ? <MedicineSheet medicine={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      {isMerging ? (
        <MergeSheet
          medicines={chosen}
          onClose={() => setIsMerging(false)}
          onDone={() => {
            setIsMerging(false);
            setChosen([]);
          }}
        />
      ) : null}
    </Page>
  );
}

function MedicineCard({ medicine: { name, ingredient, strength, unit, pack, group }, menu }: { medicine: MedicineItem; menu: MenuItem[] }) {
  // The strength is in most names already.
  const facts = [name.includes(strength) ? "" : strength, unitText(unit, Number(pack)), group].filter(Boolean).join(", ");
  return (
    <Card className="flex-row items-center gap-2 py-3 pl-3.5 pr-1.5">
      <View className="min-w-0 flex-1">
        <Text kind="bare" className="text-[16px] font-semibold leading-[22px]">
          {name}
        </Text>
        {ingredient ? <Text tone="quiet">{ingredient}</Text> : null}
        {facts ? <Text tone="faint">{facts}</Text> : null}
      </View>
      <MenuButton label={name} items={menu} />
    </Card>
  );
}
