import type { Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useNames } from "@/features/reference-data/api";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { FilterButton } from "@/shared/ui/filter-button";
import { FilterGroup } from "@/shared/ui/filter-group";
import { FiltersInUse } from "@/shared/ui/filters-in-use";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import type { StateViewProps } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { formatCurrency } from "@/shared/utils/format";
import { formatShortDate, formatTime } from "@/shared/utils/format-date";
import { timeLeft } from "@/shared/utils/time-left";
import { fetchMarket, fetchMyQuotes, fetchMyRequests, rxRfqKeys, type MarketFilters, type RxRfqListItem } from "./api";
import type { RxRfqResponseStatusType, RxRfqStatusType } from "./types/rxrfqs.types";
import { useMine } from "./use-mine";

export type RequestView = "market" | "mine" | "quotes";

export const REQUEST_VIEWS: { value: RequestView; label: string }[] = [
  { value: "market", label: "Market" },
  { value: "mine", label: "My requests" },
  { value: "quotes", label: "My quotes" },
];

interface ListProps {
  view: RequestView;
  onView: (view: RequestView) => void;
  /** The one that is open beside the list. */
  openId?: string;
  onNew?: () => void;
}

const NO_FILTERS: MarketFilters = { regions: [], categories: [] };

/** Search, tabs and filters over one of the three lists. Each list keeps its own search. */
export function RequestList(props: ListProps) {
  if (props.view === "mine") return <MyRequests {...props} />;
  if (props.view === "quotes") return <MyQuotes {...props} />;
  return <Market {...props} />;
}

function Head({ view, onView, search, filters }: Pick<ListProps, "view" | "onView"> & { search: ReactNode; filters: ReactNode }) {
  return (
    <View className="gap-3 px-4 py-3 web:md:flex-col-reverse web:md:border-b web:md:border-line web:md:px-3">
      <View className="flex-row items-center gap-2.5">
        <View className="min-w-0 flex-1">{search}</View>
        {filters}
      </View>
      <ViewTabs label="Show" views={REQUEST_VIEWS} value={view} onChange={onView} />
    </View>
  );
}

const hrefOf = (view: RequestView, id: string) =>
  `/rfqs/record?id=${id}${view === "market" ? "" : `&view=${view}`}` as Href;

const items = (count: number) => `${count} ${count === 1 ? "item" : "items"}`;

const noMatch = (onClear: () => void, what = "requests"): StateViewProps => ({
  icon: "filter-remove-outline",
  title: `No ${what} match`,
  text: "Try fewer words, or other filters.",
  action: { label: "Clear all", kind: "outline", onPress: onClear },
});

/** "Tomorrow, 5 pm" while it is close, then the date. */
function closes({ deadline }: Pick<RxRfqListItem, "deadline">) {
  const { state, title } = timeLeft(deadline);
  const day = state === "soon" ? (title.includes("today") ? "Today" : "Tomorrow") : null;
  return { end: day ? `${day}, ${formatTime(deadline)}` : formatShortDate(deadline), isSoon: state === "soon" };
}

function Market({ view, onView, openId }: ListProps) {
  const [text, setText] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const search = useDebounced(text, 300);
  const list = usePagedList(rxRfqKeys.market(search, filters), (cursor, signal) =>
    fetchMarket(search, filters, cursor, signal),
  );
  const regions = useNames("regions");
  const categories = useNames("rxrfq_categories");
  const chosen = [...filters.regions, ...filters.categories];
  const clear = () => {
    setText("");
    setFilters(NO_FILTERS);
  };
  const remove = (name: string) =>
    setFilters({
      regions: filters.regions.filter((region) => region !== name),
      categories: filters.categories.filter((category) => category !== name),
    });

  return (
    <>
      <Head
        view={view}
        onView={onView}
        search={<SearchField label="Search medicine or facility" value={text} onChange={setText} />}
        filters={
          <FilterButton
            count={chosen.length}
            onClear={() => setFilters(NO_FILTERS)}
            body={
              <>
                <FilterGroup
                  label="Region"
                  options={regions}
                  chosen={filters.regions}
                  onChange={(next) => setFilters({ ...filters, regions: next })}
                />
                <FilterGroup
                  label="Category"
                  options={categories}
                  chosen={filters.categories}
                  onChange={(next) => setFilters({ ...filters, categories: next })}
                />
              </>
            }
          />
        }
      />
      {chosen.length ? (
        <View className="px-4 pb-3 web:md:border-b web:md:border-line web:md:px-3 web:md:py-2">
          <FiltersInUse
            filters={chosen.map((name) => ({ key: name, label: name }))}
            onRemove={remove}
            onClear={() => setFilters(NO_FILTERS)}
          />
        </View>
      ) : null}
      <PagedListView
        list={list}
        keyOf={(row) => row.id}
        hasFloatingButton
        empty={
          search || chosen.length
            ? noMatch(clear)
            : { icon: "file-document-outline", title: "No open requests", text: "New ones show here as facilities post them." }
        }
        renderItem={(row) => (
          <ListRow
            top={row.code}
            title={row.title}
            note={`${row.facilityName} · ${items(row.itemCount)}`}
            {...closes(row)}
            isSelected={row.id === openId}
            href={hrefOf(view, row.id)}
          />
        )}
      />
    </>
  );
}

const REQUEST_STATUSES: RxRfqStatusType[] = ["draft", "published", "expired", "closed", "awarded", "cancelled"];
const QUOTE_STATUSES: RxRfqResponseStatusType[] = ["submitted", "underReview", "accepted", "rejected"];

/** People tick the word they see. The database gets its own name for it. */
function StatusFilter<T extends string>({
  statuses,
  words,
  chosen,
  onChange,
}: {
  statuses: T[];
  words: Record<T, { label: string }>;
  chosen: T[];
  onChange: (chosen: T[]) => void;
}) {
  return (
    <FilterButton
      count={chosen.length}
      onClear={() => onChange([])}
      body={
        <FilterGroup
          label="Status"
          options={statuses.map((status) => words[status].label)}
          chosen={chosen.map((status) => words[status].label)}
          onChange={(labels) => onChange(statuses.filter((status) => labels.includes(words[status].label)))}
        />
      }
    />
  );
}

function MyRequests({ view, onView, openId, onNew }: ListProps) {
  const mine = useMine();
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<RxRfqStatusType[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(rxRfqKeys.requests(mine, search, statuses), (cursor, signal) =>
    fetchMyRequests(mine, search, statuses, cursor, signal),
  );
  return (
    <>
      <Head
        view={view}
        onView={onView}
        search={<SearchField label="Search my requests" value={text} onChange={setText} />}
        filters={
          <StatusFilter statuses={REQUEST_STATUSES} words={STATUS_WORDS.rxrfq} chosen={statuses} onChange={setStatuses} />
        }
      />
      <PagedListView
        list={list}
        keyOf={(row) => row.id}
        hasFloatingButton
        empty={
          search || statuses.length
            ? noMatch(() => {
                setText("");
                setStatuses([]);
              })
            : {
                icon: "file-document-outline",
                tone: "blue",
                title: "No RxRFQs yet",
                text: "Ask for prices once, and suppliers send you quotes.",
                action: onNew && { label: "New RxRFQ", icon: "plus", onPress: onNew },
              }
        }
        renderItem={(row) => (
          <ListRow
            top={row.code}
            title={row.title}
            note={[
              items(row.itemCount),
              row.status === "draft" ? null : `${row.quoteCount} ${row.quoteCount === 1 ? "quote" : "quotes"}`,
              row.status === "published" && !row.isRemoved ? `closes ${closes(row).end.replace(/^T/, "t")}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            tag={
              row.isRemoved ? (
                <Tag label="Removed" tone="red" icon="alert-circle-outline" />
              ) : (
                <StatusTag of="rxrfq" value={row.status} />
              )
            }
            isSelected={row.id === openId}
            href={hrefOf(view, row.id)}
          />
        )}
      />
    </>
  );
}

function MyQuotes({ view, onView, openId }: ListProps) {
  const mine = useMine();
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<RxRfqResponseStatusType[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(rxRfqKeys.myQuotes(mine, search, statuses), (cursor, signal) =>
    fetchMyQuotes(mine, search, statuses, cursor, signal),
  );
  return (
    <>
      <Head
        view={view}
        onView={onView}
        search={<SearchField label="Search my quotes" value={text} onChange={setText} />}
        filters={
          <StatusFilter statuses={QUOTE_STATUSES} words={STATUS_WORDS.quote} chosen={statuses} onChange={setStatuses} />
        }
      />
      <PagedListView
        list={list}
        keyOf={(row) => row.id}
        empty={
          search || statuses.length
            ? noMatch(() => {
                setText("");
                setStatuses([]);
              }, "quotes")
            : {
                icon: "send-outline",
                tone: "blue",
                title: "No quotes yet",
                text: "Quotes you send will show here.",
                action: { label: "See the market", onPress: () => onView("market") },
              }
        }
        renderItem={(row) => (
          <ListRow
            top={row.request?.code ?? "Request closed"}
            title={row.request?.title ?? `Your quote of ${formatShortDate(row.submittedAt ?? row.createdAt)}`}
            note={[row.request?.facilityName, items(row.itemCount)].filter(Boolean).join(" · ")}
            strong={formatCurrency(row.total, row.currency)}
            tag={<StatusTag of="quote" value={row.status} />}
            isSelected={row.requestId === openId}
            // A request that closed is no longer shown to suppliers. Their own quote always is.
            href={row.request ? hrefOf(view, row.requestId) : (`/rfqs/quote?id=${row.id}` as Href)}
          />
        )}
      />
    </>
  );
}
