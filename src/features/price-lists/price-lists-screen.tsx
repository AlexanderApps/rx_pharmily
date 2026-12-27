import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { SettingsListPage, SettingsListRow } from "@/features/settings/settings-list-page";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { useLayout } from "@/shared/layout/use-layout";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { MenuButton } from "@/shared/ui/menu-button";
import { SearchField } from "@/shared/ui/search-field";
import { SelectField } from "@/shared/ui/select-field";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { goBackOr } from "@/shared/utils/go-back-or";
import { formatShortDate } from "@/shared/utils/format-date";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { refreshPrices, removePriceList, usePriceLists, type PriceList } from "./api";
import { NewPriceListDialog } from "./new-price-list";
import { canSearch, Prices } from "./prices";

type Params = {
  facility?: string;
  id?: string;
  /** The dialog for a new one is open, on a PC. */
  new?: string;
};

export const priceListsHref = (facility: string) => `/price-lists?facility=${facility}` as Href;
const listHref = (facility: string, id?: string) => `/price-lists/record?facility=${facility}${id ? `&id=${id}` : ""}` as Href;

const itemsText = (count: number) => `${count.toLocaleString("en")} ${count === 1 ? "item" : "items"}`;
const listNote = ({ count, isFromErp, changedAt }: PriceList) =>
  `${itemsText(count)}, ${isFromErp ? `synced ${timeAgoInText(changedAt)}` : formatShortDate(changedAt)}`;

/** /price-lists is the list on a phone. /price-lists/record is one of them, with the list beside it on a PC. */
export function PriceListsScreen({ isOnRecord }: { isOnRecord: boolean }) {
  const layout = useLayout();
  const isPhone = layout === "phone";
  // Beside the title there is only room for it on a PC.
  const isNarrow = isPhone || layout === "tablet";
  const me = useMe();
  const client = useQueryClient();
  const { facility: asked, id, new: isAdding } = useLocalSearchParams<Params>();
  const facility = me.facilities.find((one) => one.id === asked) ?? me.facilities[0];
  const facilityId = facility?.id ?? "";
  const { data: lists, error, refetch } = usePriceLists(facilityId);
  const [search, setSearch] = useState({ in: "", text: "" });
  if (!isPhone && !isOnRecord) return <Redirect href={listHref(facilityId)} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={priceListsHref(facilityId)} />;

  const open = lists?.find((list) => list.id === id) ?? (isPhone ? undefined : lists?.[0]);

  // Another list starts with an empty search.
  const text = search.in === open?.id ? search.text : "";
  const searchField =
    open && canSearch(open) ? (
      <SearchField label="Search this list" value={text} onChange={(next) => setSearch({ in: open.id, text: next })} />
    ) : null;

  const remove = async (list: PriceList) => {
    const isSure = await confirm({
      title: `Delete ${list.title}?`,
      message: "Nobody at the facility can use it in a quote any more. Quotes that were sent stay as they are.",
      confirmLabel: "Delete price list",
      destructive: true,
    });
    if (!isSure) return;
    try {
      await removePriceList(list.id);
    } catch (failure) {
      return toast.error(`Not deleted. ${toAppError(failure).message}`);
    }
    if (isPhone) goBackOr(priceListsHref(facilityId));
    else router.replace(listHref(facilityId));
    await refreshPrices(client, facilityId);
    toast.success(`${list.title} is deleted`);
  };

  const add = () => (isPhone ? router.push(`/price-lists/new?facility=${facilityId}` as Href) : router.setParams({ new: "1" }));
  const options = me.facilities.map(({ id: value, name: label }) => ({ value, label }));
  const pick = (next: string) =>
    isPhone ? router.setParams({ facility: next }) : router.replace(listHref(next));

  const state = !facility ? (
    <StateView
      icon="domain"
      tone="blue"
      title="No facility yet"
      text="Price lists belong to a facility. Join the one you work for, or add it."
      action={{ label: "My facilities", onPress: () => router.push("/facilities" as Href) }}
    />
  ) : error && !lists ? (
    <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
  ) : !lists ? (
    <RecordSkeleton />
  ) : !lists.length ? (
    <StateView
      icon="cash-multiple"
      tone="blue"
      title="No price list yet"
      text="Paste your prices once, and they are filled in when you send a quote."
      action={{ label: "New price list", onPress: add }}
    />
  ) : isOnRecord && !open ? (
    <StateView icon="cash-multiple" title="This price list isn't there" text="Someone may have deleted it." />
  ) : undefined;

  const rows = (lists ?? []).map((list) => (
    <SettingsListRow
      key={list.id}
      icon={list.isFromErp ? "sync" : "table"}
      title={list.title}
      note={listNote(list)}
      href={listHref(facilityId, list.id)}
      isSelected={!isPhone && list.id === open?.id}
    />
  ));

  return (
    <>
      <SettingsListPage
        at="prices"
        title="Price lists"
        subtitle={facility?.name}
        listLabel="Price lists"
        action={facility ? { label: "New price list", icon: "plus", hasIcon: true, kind: "main", onPhone: "header", onPress: add } : undefined}
        listHead={
          options.length < 2 ? undefined : isPhone ? (
            <ChoiceRow label="Facility" options={options} value={facilityId} onChange={pick} isSmall isFitted />
          ) : (
            <SelectField label="Facility" options={options} value={facilityId} onChange={pick} />
          )
        }
        list={isPhone ? <View className="overflow-hidden rounded-2xl border border-line bg-card">{rows.map(withLine)}</View> : rows}
        listNote={
          lists?.some((list) => list.isFromErp)
            ? "Everyone at the facility can use these when they send a quote. The one from your ERP is changed there."
            : "Everyone at the facility can use these when they send a quote."
        }
        record={
          open
            ? {
                id: open.id,
                title: open.title,
                subtitle: open.isFromErp
                  ? `${itemsText(open.count)}, synced ${timeAgoInText(open.changedAt)}`
                  : `${itemsText(open.count)}, added on ${formatShortDate(open.changedAt)}`,
                phoneActions: open.isFromErp
                  ? undefined
                  : [{ label: "Delete", icon: "trash-can-outline", kind: "icon", onPress: () => void remove(open) }],
                tools: (
                  <>
                    {isNarrow ? null : <View className="w-[260px] shrink">{searchField}</View>}
                    {open.isFromErp ? null : (
                      <MenuButton
                        label={open.title}
                        items={[{ label: "Delete price list", icon: "trash-can-outline", isDanger: true, onPress: () => void remove(open) }]}
                      />
                    )}
                  </>
                ),
                body: (
                  <>
                    {isNarrow ? searchField : null}
                    <Prices key={open.id} list={open} text={text} />
                  </>
                ),
              }
            : null
        }
        state={state}
        isOnRecord={isOnRecord}
        listHref={priceListsHref(facilityId)}
      />
      {facility && !isPhone ? (
        <NewPriceListDialog
          key={isAdding ? "open" : "closed"}
          facility={facility}
          isOpen={!!isAdding}
          onClose={() => router.setParams({ new: undefined })}
          onSaved={(saved) => router.replace(listHref(facilityId, saved))}
        />
      ) : null}
    </>
  );
}

const withLine = (row: React.ReactElement, index: number) => (
  <View key={row.key} className={index ? "border-t border-line" : ""}>
    {row}
  </View>
);
