import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { useState } from "react";
import { useMine } from "@/features/auth/mine";
import { useNames } from "@/features/reference-data/api";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { BrowseAndPanel, type PanelView, type Views } from "@/shared/layout/browse-and-panel";
import type { PageInfo } from "@/shared/layout/page-info";
import { BrowseCard } from "@/shared/ui/browse-card";
import { FilterGroup } from "@/shared/ui/filter-group";
import { noMatch } from "@/shared/ui/list-head";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { RadioList } from "@/shared/ui/radio-list";
import { RecordCard } from "@/shared/ui/record-card";
import { SearchField } from "@/shared/ui/search-field";
import { StatusTag } from "@/shared/ui/status-tag";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { amountText, askedText } from "@/shared/utils/amount";
import { formatExpiry } from "@/shared/utils/expiry";
import { formatShortDate } from "@/shared/utils/format-date";
import { timeAgoInText } from "@/shared/utils/time-ago";
import {
  donationKeys,
  donationTitle,
  fetchAvailable,
  fetchMyClaims,
  fetchMyDonations,
  fetchMyPlace,
  fetchNearest,
  isAvailable,
  titleOf,
  type MyDonation,
} from "./api";
import { ExpiryTag } from "./expiry-tag";
import type { DonationResponseStatus, DonationStatus } from "./types/donation.types";
import { DONATION_CATEGORIES } from "./utils/donation-categories";

export interface ListProps {
  page: PageInfo;
  views: Views;
  panel: PanelView | null;
  onClosePanel: () => void;
  /** What is open in the panel. */
  openId?: string;
  openItemId?: string;
  onGive?: () => void;
}

/** "?id=…" with what is given, in the order it is given. */
export function recordHref(params: Record<string, string | undefined>): Href {
  const query = Object.entries(params).flatMap(([name, value]) => (value ? [`${name}=${encodeURIComponent(value)}`] : []));
  return `/donations/record${query.length ? `?${query.join("&")}` : ""}` as Href;
}

const MONTHS = [
  { value: "0", label: "Any time" },
  { value: "3", label: "Over 3 months" },
  { value: "6", label: "Over 6 months" },
  { value: "12", label: "Over a year" },
];

/** Every item that can be asked for, as a card of its own. */
export function Available({ page, views, panel, onClosePanel, openItemId }: ListProps) {
  const { facilityIds } = useMine();
  const [text, setText] = useState("");
  const [months, setMonths] = useState("0");
  const [regions, setRegions] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [isNearest, setIsNearest] = useState(false);
  const search = useDebounced(text, 300);
  const { data: place = null } = useQuery({
    queryKey: ["my-place", facilityIds],
    queryFn: ({ signal }) => fetchMyPlace(facilityIds, signal),
    enabled: facilityIds.length > 0,
  });
  const from = isNearest ? place : null;
  const filters = { months: Number(months), regions, categories };
  const list = usePagedList(donationKeys.available(search, filters, from), (cursor, signal) =>
    from ? fetchNearest(search, filters, from, cursor, signal) : fetchAvailable(search, filters, cursor, signal),
  );
  const count = (months === "0" ? 0 : 1) + regions.length + categories.length;
  const clearFilters = () => {
    setMonths("0");
    setRegions([]);
    setCategories([]);
  };

  return (
    <BrowseAndPanel
      page={page}
      views={views}
      panel={panel}
      onClosePanel={onClosePanel}
      search={<SearchField label="Search medicine or facility" value={text} onChange={setText} />}
      filters={{
        count,
        onClear: clearFilters,
        body: (
          <>
            {place ? (
              <RadioList
                label="Order"
                value={isNearest ? "nearest" : "newest"}
                onChange={(order) => setIsNearest(order === "nearest")}
                options={[
                  { value: "newest", label: "Newest first" },
                  { value: "nearest", label: `Nearest to ${place.facilityName}` },
                ]}
              />
            ) : null}
            <RadioList label="Expires in" options={MONTHS} value={months} onChange={setMonths} />
            <FilterGroup label="Region" options={useNames("regions")} chosen={regions} onChange={setRegions} />
            <FilterGroup
              label="Category"
              options={[...DONATION_CATEGORIES]}
              chosen={categories}
              onChange={setCategories}
            />
          </>
        ),
      }}
    >
      <PagedListView
        list={list}
        keyOf={(item) => item.id}
        isGrid
        empty={
          search || count
            ? noMatch("donations", () => {
                setText("");
                clearFilters();
              })
            : { icon: "hand-heart-outline", title: "Nothing to give away now", text: "New donations show here as facilities post them." }
        }
        renderItem={(item) => (
          <BrowseCard
            app="donation"
            icon="pill"
            title={item.product}
            amount={amountText(item.quantity, item.unit)}
            tag={<ExpiryTag date={item.expires} />}
            tagNote={formatExpiry(item.expires)}
            place={[item.facilityName, item.facilityLocation].filter(Boolean).join(", ")}
            isSelected={item.id === openItemId}
            href={recordHref({ id: item.donationId, item: item.id })}
          />
        )}
      />
    </BrowseAndPanel>
  );
}

const STATUSES: DonationStatus[] = ["opened", "hidden", "closed"];

/** Ticked by the word people see. The database gets its own name for it. */
function StatusGroup<T extends string>({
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
    <FilterGroup
      label="Status"
      options={statuses.map((status) => words[status].label)}
      chosen={chosen.map((status) => words[status].label)}
      onChange={(labels) => onChange(statuses.filter((status) => labels.includes(words[status].label)))}
    />
  );
}

/** What came of it, and whether something waits for an answer. */
function footOf({ waiting, approved, status }: MyDonation): string {
  const claims = (count: number) => `${count} ${count === 1 ? "claim" : "claims"}`;
  if (waiting) return `${claims(waiting)} waiting`;
  if (status === "hidden") return "Hidden from others";
  return approved ? `${claims(approved)} approved` : "No claims yet";
}

export function MyDonations({ page, views, panel, onClosePanel, openId, onGive }: ListProps) {
  const mine = useMine();
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<DonationStatus[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(donationKeys.mine(mine, search, statuses), (cursor, signal) =>
    fetchMyDonations(mine, search, statuses, cursor, signal),
  );
  return (
    <BrowseAndPanel
      page={page}
      views={views}
      panel={panel}
      onClosePanel={onClosePanel}
      search={<SearchField label="Search my donations" value={text} onChange={setText} />}
      filters={{
        count: statuses.length,
        onClear: () => setStatuses([]),
        body: <StatusGroup statuses={STATUSES} words={STATUS_WORDS.donation} chosen={statuses} onChange={setStatuses} />,
      }}
    >
      <PagedListView
        list={list}
        keyOf={(donation) => donation.id}
        isGrid
        empty={
          search || statuses.length
            ? noMatch("donations", () => {
                setText("");
                setStatuses([]);
              })
            : {
                icon: "hand-heart-outline",
                tone: "blue",
                title: "No donations yet",
                text: "Give away what you won't use before it expires. Others ask for it here, and you decide who gets it.",
                action: onGive && { label: "Give a donation", icon: "plus", onPress: onGive },
              }
        }
        renderItem={(donation) => {
          const left = donation.items.filter((item) => isAvailable(item));
          return (
            <RecordCard
              top={donation.code}
              tag={
                donation.isRemoved ? (
                  <Tag label="Removed" tone="red" icon="alert-circle-outline" />
                ) : (
                  <StatusTag of="donation" value={donation.status} />
                )
              }
              title={donationTitle(donation)}
              note={left.map((item) => amountText(item.quantity, item.unit)).join(", ") || "Nothing left"}
              foot={footOf(donation)}
              isWaiting={donation.waiting > 0}
              isSelected={donation.id === openId}
              href={recordHref({ id: donation.id, view: "mine" })}
            />
          );
        }}
      />
    </BrowseAndPanel>
  );
}

const CLAIM_STATUSES: DonationResponseStatus[] = ["pending", "approved", "rejected"];

export function MyClaims({ page, views, panel, onClosePanel, openId }: ListProps) {
  const mine = useMine();
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<DonationResponseStatus[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(donationKeys.myClaims(mine, search, statuses), (cursor, signal) =>
    fetchMyClaims(mine, search, statuses, cursor, signal),
  );
  return (
    <BrowseAndPanel
      page={page}
      views={views}
      panel={panel}
      onClosePanel={onClosePanel}
      search={<SearchField label="Search my claims" value={text} onChange={setText} />}
      filters={{
        count: statuses.length,
        onClear: () => setStatuses([]),
        body: <StatusGroup statuses={CLAIM_STATUSES} words={STATUS_WORDS.request} chosen={statuses} onChange={setStatuses} />,
      }}
    >
      <PagedListView
        list={list}
        keyOf={(claim) => claim.id}
        isGrid
        empty={
          search || statuses.length
            ? noMatch("claims", () => {
                setText("");
                setStatuses([]);
              })
            : {
                icon: "send-outline",
                tone: "blue",
                title: "No claims yet",
                text: "What you ask for shows here, with the answer.",
                action: { label: "See what is available", onPress: () => views.onChange("available") },
              }
        }
        renderItem={(claim) => (
          <RecordCard
            top={claim.donation?.code ?? formatShortDate(claim.createdAt)}
            tag={
              claim.isRemoved ? (
                <Tag label="Removed" tone="red" icon="alert-circle-outline" />
              ) : (
                <StatusTag of="request" value={claim.status} />
              )
            }
            title={titleOf(
              claim.items.map((item) => item.product),
              "Not finished",
            )}
            note={claim.items.map((item) => askedText(item.quantity, item.unit)).join(", ") || "It has no items yet"}
            foot={claim.donation ? `From ${claim.donation.facilityName}` : `Asked ${timeAgoInText(claim.createdAt)}`}
            isSelected={claim.id === openId}
            href={recordHref({ claim: claim.id, view: "claims" })}
          />
        )}
      />
    </BrowseAndPanel>
  );
}
