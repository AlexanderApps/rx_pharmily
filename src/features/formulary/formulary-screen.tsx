import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { useNames } from "@/features/reference-data/api";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { FilterSheet } from "@/shared/ui/filter-button";
import { RadioList } from "@/shared/ui/radio-list";
import { SearchField } from "@/shared/ui/search-field";
import { SelectField } from "@/shared/ui/select-field";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { useFormularyCount } from "./api";
import { MedicineList } from "./medicine-list";
import { SuggestDialog } from "./suggest";
import { SuggestionList } from "./suggestion-list";

type Params = {
  view?: "mine";
  /** The dialog to suggest one is open, on a PC. */
  suggest?: string;
};

type Shown = "all" | "mine";

const VIEWS: { value: Shown; label: string }[] = [
  { value: "all", label: "All medicines" },
  { value: "mine", label: "My suggestions" },
];

const countText = (count: number) => `${count.toLocaleString("en")} ${count === 1 ? "medicine" : "medicines"}`;

export function FormularyScreen() {
  return (
    <FeatureGate feature="Formulary" title="Formulary">
      <Formulary />
    </FeatureGate>
  );
}

function Formulary() {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isTablet = layout === "tablet";
  const me = useMe();
  const { view: asked, suggest } = useLocalSearchParams<Params>();
  const view: Shown = asked === "mine" ? "mine" : "all";
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [isFiltering, setIsFiltering] = useState(false);
  const search = useDebounced(text.trim(), 300);
  const count = useFormularyCount(search, group);
  const groups = [{ value: "", label: "All" }, ...useNames("medication_categories").map((name) => ({ value: name, label: name }))];

  const canSuggest = can(me, "formulary.request");
  const add = () => (isPhone ? router.push("/formulary/suggest" as Href) : router.setParams({ suggest: "1" }));
  const clear = () => {
    setText("");
    setGroup("");
  };
  const isAll = view === "all";
  const actions: PageAction[] = [
    ...(isAll
      ? [{ label: "Filter", icon: "filter-variant", kind: "icon", only: "phone", isOn: !!group, onPress: () => setIsFiltering(true) } as const]
      : []),
    ...(canSuggest
      ? [{ label: "Suggest a medicine", icon: "plus", hasIcon: true, kind: isPhone ? "outline" : "main", onPhone: "bar", onPress: add } as const]
      : []),
  ];

  const tabs = (
    <ViewTabs
      label="Show"
      views={VIEWS}
      value={view}
      onChange={(next) => router.setParams({ view: next === "mine" ? next : undefined })}
    />
  );
  const found = (
    <Text tone="faint" aria-live="polite" numberOfLines={1} className="ml-auto shrink-0 tabular-nums">
      {count === undefined ? "" : countText(count)}
    </Text>
  );
  const searchField = <SearchField label="Search by name or active ingredient" value={text} onChange={setText} />;
  return (
    <Page title="Formulary" subtitle={isPhone && isAll && count !== undefined ? countText(count) : undefined} actions={actions}>
      <View className="flex-1 web:md:gap-4 web:md:px-6 web:md:pt-5">
        {isPhone ? (
          <View className="gap-3 px-4 pb-3 pt-3.5">
            {isAll ? searchField : null}
            {tabs}
          </View>
        ) : (
          <View className="min-h-[38px] flex-row flex-wrap items-center gap-3">
            <View className={isTablet ? "w-full flex-row items-center justify-between" : "shrink-0"}>
              {tabs}
              {isTablet && isAll ? found : null}
            </View>
            {isAll ? (
              <>
                <View className="w-[360px] shrink">{searchField}</View>
                <View className="w-[210px] shrink">
                  <SelectField label="Group" isLabelInside options={groups} value={group} onChange={setGroup} />
                </View>
                {isTablet ? null : found}
              </>
            ) : null}
          </View>
        )}
        {isAll ? (
          <MedicineList search={search} group={group} count={count} onClear={clear} onSuggest={canSuggest ? add : undefined} />
        ) : (
          <SuggestionList onSuggest={canSuggest ? add : undefined} />
        )}
      </View>
      {isPhone ? (
        <FilterSheet
          isOpen={isFiltering}
          onClose={() => setIsFiltering(false)}
          onClear={() => setGroup("")}
          found={count}
          body={<RadioList label="Group" options={groups} value={group} onChange={setGroup} />}
        />
      ) : (
        <SuggestDialog key={suggest ? "open" : "closed"} isOpen={!!suggest && canSuggest} onClose={() => router.setParams({ suggest: undefined })} />
      )}
    </Page>
  );
}
