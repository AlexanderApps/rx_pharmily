import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { FeatureGate } from "@/features/auth/feature-gate";
import { useMe } from "@/features/auth/me";
import { usePriceLists, type PriceList } from "@/features/price-lists/api";
import { priceListsHref } from "@/features/price-lists/price-lists-screen";
import { toAppError } from "@/lib/app-error";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Checkbox, TickChip } from "@/shared/ui/checkbox";
import { FilterSheet } from "@/shared/ui/filter-button";
import { RadioList } from "@/shared/ui/radio-list";
import { SearchField } from "@/shared/ui/search-field";
import { SelectField } from "@/shared/ui/select-field";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { isEnough, MOST_FOUND, useFoundPrices } from "./api";
import { comparePrices } from "./compare";
import { PriceCards, PriceTable } from "./price-rows";

export function PriceCheckerScreen() {
  return (
    <FeatureGate feature="price_checker" title="Price Checker">
      <PriceChecker />
    </FeatureGate>
  );
}

/** As many columns as fit beside each other. The rest can be ticked. */
const TICKED_AT_FIRST = 6;

/** The newest ones, and always the one from the ERP, which is the last. */
const firstTicked = (lists: PriceList[]) =>
  lists.length <= TICKED_AT_FIRST ? lists : [...lists.slice(0, TICKED_AT_FIRST - 1), ...lists.slice(-1)];

function PriceChecker() {
  const isPhone = useLayout() === "phone";
  const me = useMe();
  const { facility: asked } = useLocalSearchParams<{ facility?: string }>();
  const facility = me.facilities.find((one) => one.id === asked) ?? me.facilities[0];
  const facilityId = facility?.id ?? "";
  const { data: all, error, refetch } = usePriceLists(facilityId);
  const [text, setText] = useState("");
  // What they ticked, for each facility they looked at.
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [isFiltering, setIsFiltering] = useState(false);

  const ticked = chosen[facilityId] ?? firstTicked(all ?? []).map((list) => list.id);
  const lists = (all ?? []).filter((list) => ticked.includes(list.id));
  const toggle = (id: string, isTicked: boolean) =>
    setChosen({ ...chosen, [facilityId]: isTicked ? [...ticked, id] : ticked.filter((one) => one !== id) });

  const facilities = me.facilities.map(({ id: value, name: label }) => ({ value, label }));
  const pick = (next: string) => router.setParams({ facility: next });
  const hasFilters = !!all?.length && (all.length > 1 || facilities.length > 1);
  const actions: PageAction[] = hasFilters
    ? [{ label: "Filter", icon: "filter-variant", kind: "icon", only: "phone", onPress: () => setIsFiltering(true) }]
    : [];

  const search = <SearchField label="Search a medicine" value={text} onChange={setText} />;
  return (
    <Page title="Price Checker" subtitle={isPhone || facilities.length < 2 ? facility?.name : undefined} actions={actions}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="grow gap-3 p-4 pb-8 web:md:gap-4 web:md:p-6 web:md:pt-5">
        {isPhone ? (
          all?.length ? search : null
        ) : (
          <>
            {all?.length || facilities.length > 1 ? (
              <View className="flex-row gap-3">
                <View className="w-[420px] shrink">{search}</View>
                {facilities.length > 1 ? (
                  <View className="w-[250px] shrink">
                    <SelectField label="Facility" isLabelInside options={facilities} value={facilityId} onChange={pick} />
                  </View>
                ) : null}
              </View>
            ) : null}
            {all && all.length > 1 ? (
              <View role="group" aria-label="Look in" className="flex-row flex-wrap items-center gap-2">
                <Text tone="faint" className="mr-1">
                  Look in
                </Text>
                {all.map((list) => (
                  <TickChip
                    key={list.id}
                    label={list.title}
                    isChecked={ticked.includes(list.id)}
                    onChange={(isTicked) => toggle(list.id, isTicked)}
                  />
                ))}
              </View>
            ) : null}
          </>
        )}
        {!facility ? (
          <StateView
            icon="domain"
            tone="blue"
            title="No facility yet"
            text="Prices come from the price lists of your facility. Join the one you work for, or add it."
            action={{ label: "My facilities", onPress: () => router.push("/facilities" as Href) }}
          />
        ) : !all ? (
          error ? (
            <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
          ) : (
            <RowsSkeleton />
          )
        ) : !all.length ? (
          <StateView
            icon="cash-multiple"
            tone="blue"
            title="No price list yet"
            text={`Add the price lists of ${facility.name}, and compare what a medicine costs in each.`}
            action={{ label: "Open price lists", onPress: () => router.push(priceListsHref(facilityId)) }}
          />
        ) : (
          <Found text={text} lists={lists} facilityId={facilityId} />
        )}
      </ScrollView>
      {isPhone && hasFilters ? (
        <FilterSheet
          isOpen={isFiltering}
          onClose={() => setIsFiltering(false)}
          onClear={() => setChosen({})}
          body={
            <>
              {facilities.length > 1 ? <RadioList label="Facility" options={facilities} value={facilityId} onChange={pick} /> : null}
              <View role="group" aria-label="Look in">
                <Text kind="label" tone="quiet" className="pb-1">
                  Look in
                </Text>
                {all?.map((list) => (
                  <Checkbox
                    key={list.id}
                    label={list.title}
                    isChecked={ticked.includes(list.id)}
                    onChange={(isTicked) => toggle(list.id, isTicked)}
                  />
                ))}
              </View>
            </>
          }
        />
      ) : null}
    </Page>
  );
}

function Found({ text, lists, facilityId }: { text: string; lists: PriceList[]; facilityId: string }) {
  const isPhone = useLayout() === "phone";
  const search = useDebounced(text.trim(), 300);
  const { data: found, error, refetch } = useFoundPrices(
    search,
    lists.map((list) => list.id),
  );
  if (!lists.length) {
    return <StateView icon="cash-multiple" title="No price list ticked" text="Tick one or more to look in." />;
  }
  if (!isEnough(text)) {
    return (
      <StateView
        icon="cash-check"
        tone="blue"
        title="What does it cost?"
        text="Type three letters or more of a medicine. You see its price in each of your price lists."
      />
    );
  }
  if (!found) return error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RowsSkeleton />;
  const rows = comparePrices(found, search);
  if (!rows.length) {
    return (
      <StateView
        icon="magnify"
        title={`Nothing called “${search}”`}
        text={lists.length === 1 ? `It isn't in ${lists[0].title}.` : "It isn't in any of the price lists that are ticked."}
      />
    );
  }
  const isAllCedis = rows.every((row) => row.currency === "GHS");
  const hasLowest = rows.some((row) => row.lowest !== null);
  const green = hasLowest ? " The lowest one is green." : "";
  const more = found.length >= MOST_FOUND ? " There are more. Type more of the name." : "";
  const countText = `${rows.length} ${rows.length === 1 ? "medicine" : "medicines"} in ${lists.length === 1 ? lists[0].title : `${lists.length} price lists`}.`;
  if (isPhone) {
    return (
      <>
        <Text kind="help" tone="faint" aria-live="polite">
          {countText}
          {hasLowest ? " The lowest price is green." : ""}
          {more}
        </Text>
        <PriceCards rows={rows} lists={lists} />
      </>
    );
  }
  return (
    <>
      <PriceTable rows={rows} lists={lists} />
      <View className="flex-row items-center gap-4">
        <Text tone="faint" aria-live="polite" className="mr-auto shrink">
          {isAllCedis ? "Prices in GHS." : "Prices in GHS, unless it says otherwise."}
          {green}
          {more}
        </Text>
        <TextLink label="Open price lists" href={priceListsHref(facilityId)} />
      </View>
    </>
  );
}
