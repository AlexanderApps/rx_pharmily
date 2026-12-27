import type { Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useMine } from "@/features/auth/mine";
import { useNames } from "@/features/reference-data/api";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { FilterButton } from "@/shared/ui/filter-button";
import { FilterGroup } from "@/shared/ui/filter-group";
import { FiltersInUse } from "@/shared/ui/filters-in-use";
import { ListHead, noMatch, StatusFilter } from "@/shared/ui/list-head";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import { StatusTag } from "@/shared/ui/status-tag";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { formatCurrency } from "@/shared/utils/format";
import { formatShortDate } from "@/shared/utils/format-date";
import { closesIn } from "@/shared/utils/time-left";
import { HasTag } from "./answer/has-tag";
import { fetchMarket, fetchMyAnswers, fetchMySearches, mediscopeKeys, outcomeOf, type SearchListItem } from "./api";
import type { MediscopeStatus } from "./types/mediscope.types";

export type SearchView = "market" | "mine" | "answers";

export const SEARCH_VIEWS: { value: SearchView; label: string }[] = [
  { value: "market", label: "Market" },
  { value: "mine", label: "My searches" },
  { value: "answers", label: "My answers" },
];

interface ListProps {
  view: SearchView;
  onView: (view: SearchView) => void;
  /** The one that is open beside the list. */
  openId?: string;
  onNew?: () => void;
}

/** Search, tabs and filters over one of the three lists. Each list keeps its own search. */
export function SearchList(props: ListProps) {
  if (props.view === "mine") return <MySearches {...props} />;
  if (props.view === "answers") return <MyAnswers {...props} />;
  return <Market {...props} />;
}

const hrefOf = (view: SearchView, id: string) =>
  `/mediscope/record?id=${id}${view === "market" ? "" : `&view=${view}`}` as Href;

/** "Closes 29 Dec", or in amber "Tomorrow, 6 pm". */
function endOf({ deadline }: SearchListItem) {
  const { end, isSoon } = closesIn(deadline);
  return { end: isSoon ? end : `Closes ${end}`, isSoon };
}

function Market({ view, onView, openId }: ListProps) {
  const [text, setText] = useState("");
  const [regions, setRegions] = useState<string[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(mediscopeKeys.market(search, regions), (cursor, signal) =>
    fetchMarket(search, regions, cursor, signal),
  );
  return (
    <>
      <ListHead
        views={SEARCH_VIEWS}
        view={view}
        onView={onView}
        search={<SearchField label="Search medicine or facility" value={text} onChange={setText} />}
        filters={
          <FilterButton
            count={regions.length}
            onClear={() => setRegions([])}
            body={<FilterGroup label="Region" options={useNames("regions")} chosen={regions} onChange={setRegions} />}
          />
        }
      />
      {regions.length ? (
        <View className="px-4 pb-3 web:md:border-b web:md:border-line web:md:px-3 web:md:py-2">
          <FiltersInUse
            filters={regions.map((name) => ({ key: name, label: name }))}
            onRemove={(name) => setRegions(regions.filter((region) => region !== name))}
            onClear={() => setRegions([])}
          />
        </View>
      ) : null}
      <PagedListView
        list={list}
        keyOf={(row) => row.id}
        hasFloatingButton
        empty={
          search || regions.length
            ? noMatch("searches", () => {
                setText("");
                setRegions([]);
              })
            : { icon: "heart-search", title: "Nobody is looking now", text: "New searches show here as facilities post them." }
        }
        renderItem={(row) => (
          <ListRow
            top={row.code}
            title={row.product}
            note={[row.facilityName, row.facilityLocation].filter(Boolean).join(", ")}
            {...endOf(row)}
            isSelected={row.id === openId}
            href={hrefOf(view, row.id)}
          />
        )}
      />
    </>
  );
}

const STATUSES: MediscopeStatus[] = ["draft", "published", "expired", "fulfilled", "closed", "cancelled"];

function MySearches({ view, onView, openId, onNew }: ListProps) {
  const mine = useMine();
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<MediscopeStatus[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(mediscopeKeys.searches(mine, search, statuses), (cursor, signal) =>
    fetchMySearches(mine, search, statuses, cursor, signal),
  );
  return (
    <>
      <ListHead
        views={SEARCH_VIEWS}
        view={view}
        onView={onView}
        search={<SearchField label="Search my searches" value={text} onChange={setText} />}
        filters={
          <StatusFilter statuses={STATUSES} words={STATUS_WORDS.mediscope} chosen={statuses} onChange={setStatuses} />
        }
      />
      <PagedListView
        list={list}
        keyOf={(row) => row.id}
        hasFloatingButton
        empty={
          search || statuses.length
            ? noMatch("searches", () => {
                setText("");
                setStatuses([]);
              })
            : {
                icon: "heart-search",
                tone: "blue",
                title: "No searches yet",
                text: "Ask once who has a medicine, and pharmacies answer you.",
                action: onNew && { label: "New search", icon: "plus", onPress: onNew },
              }
        }
        renderItem={(row) => (
          <ListRow
            top={row.code}
            title={row.product}
            note={outcomeOf(row)}
            {...(row.status === "published" && !row.isRemoved
              ? endOf(row)
              : {
                  tag: row.isRemoved ? (
                    <Tag label="Removed" tone="red" icon="alert-circle-outline" />
                  ) : (
                    <StatusTag of="mediscope" value={row.status} />
                  ),
                })}
            isSelected={row.id === openId}
            href={hrefOf(view, row.id)}
          />
        )}
      />
    </>
  );
}

function MyAnswers({ view, onView, openId }: ListProps) {
  const mine = useMine();
  const [text, setText] = useState("");
  const search = useDebounced(text, 300);
  const list = usePagedList(mediscopeKeys.myAnswers(mine, search), (cursor, signal) =>
    fetchMyAnswers(mine, search, cursor, signal),
  );
  return (
    <>
      <ListHead
        views={SEARCH_VIEWS}
        view={view}
        onView={onView}
        search={<SearchField label="Search my answers" value={text} onChange={setText} />}
      />
      <PagedListView
        list={list}
        keyOf={(row) => row.id}
        hasFloatingButton
        empty={
          search
            ? noMatch("answers", () => setText(""))
            : {
                icon: "send-outline",
                tone: "blue",
                title: "No answers yet",
                text: "When you have what someone is looking for, your answer shows here.",
                action: { label: "See the market", onPress: () => onView("market") },
              }
        }
        renderItem={(row) => (
          <ListRow
            top={row.search?.code ?? "Search closed"}
            title={row.search?.product ?? `Your answer of ${formatShortDate(row.createdAt)}`}
            note={row.search ? `For ${row.search.facilityName}` : row.note || `From ${row.facilityName}`}
            strong={formatCurrency(row.price, row.currency)}
            tag={
              row.isRemoved ? (
                <Tag label="Removed" tone="red" icon="alert-circle-outline" />
              ) : row.search?.isChosen ? (
                <Tag label="Chosen" tone="green" icon="check-circle-outline" />
              ) : (
                <HasTag availability={row.availability} />
              )
            }
            isSelected={row.requestId === openId}
            // A search that closed is no longer shown to those who answered. Everything they said is in the row.
            href={row.search ? hrefOf(view, row.requestId) : undefined}
          />
        )}
      />
    </>
  );
}
