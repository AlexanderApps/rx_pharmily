import type { Href } from "expo-router";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { BrowseAndPanel, type PanelView, type Views } from "@/shared/layout/browse-and-panel";
import type { PageInfo } from "@/shared/layout/page-info";
import { FilterGroup } from "@/shared/ui/filter-group";
import { noMatch } from "@/shared/ui/list-head";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { RadioList } from "@/shared/ui/radio-list";
import { SearchField } from "@/shared/ui/search-field";
import { StatusTag } from "@/shared/ui/status-tag";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { Tag } from "@/shared/ui/tag";
import { AdCard } from "./ad-card";
import { adKeys, fetchAds, fetchMyAds, type MyAdFilter } from "./api";
import { footOf } from "./my-ad-foot";
import { AD_CATEGORIES, moneyText } from "./plans";
import type { AdCategory } from "./types/ads.types";

export interface ListProps {
  page: PageInfo;
  views: Views;
  panel: PanelView | null;
  onClosePanel: () => void;
  /** What is open in the panel. */
  openId?: string;
  onCreate?: () => void;
}

const CATEGORIES = Object.keys(AD_CATEGORIES) as AdCategory[];

/** What people see when they open RxAds. */
export function LiveAds({ page, views, panel, onClosePanel, openId }: ListProps) {
  const [text, setText] = useState("");
  const [categories, setCategories] = useState<AdCategory[]>([]);
  const search = useDebounced(text, 300);
  const list = usePagedList(adKeys.browse(search, categories), (cursor, signal) =>
    fetchAds(search, categories, cursor, signal),
  );
  return (
    <BrowseAndPanel
      page={page}
      views={views}
      panel={panel}
      onClosePanel={onClosePanel}
      search={<SearchField label="Search ads" value={text} onChange={setText} />}
      filters={{
        count: categories.length,
        onClear: () => setCategories([]),
        body: (
          <FilterGroup
            label="Category"
            options={CATEGORIES.map((category) => AD_CATEGORIES[category])}
            chosen={categories.map((category) => AD_CATEGORIES[category])}
            onChange={(labels) => setCategories(CATEGORIES.filter((one) => labels.includes(AD_CATEGORIES[one])))}
          />
        ),
      }}
    >
      <PagedListView
        list={list}
        keyOf={(ad) => ad.id}
        isGrid
        empty={
          search || categories.length
            ? noMatch("ads", () => {
                setText("");
                setCategories([]);
              })
            : { icon: "bullhorn-outline", title: "No ads now", text: "New ones show here once an admin has approved them." }
        }
        renderItem={(ad) => (
          <AdCard
            ad={ad}
            tag={ad.isFeatured ? <Tag label="Featured" tone="blue" icon="star-outline" /> : undefined}
            note={ad.advertiser}
            isSelected={ad.id === openId}
            href={`/ads/record?id=${ad.id}` as Href}
          />
        )}
      />
    </BrowseAndPanel>
  );
}

const FILTERS: { value: MyAdFilter; label: string }[] = [
  { value: "all", label: "All" },
  ...(["unpaid", "pending", "approved", "inactive", "rejected", "ended"] as const).map((value) => ({
    value,
    label: STATUS_WORDS.ad[value].label,
  })),
];

export function MyAds({ page, views, panel, onClosePanel, openId, onCreate }: ListProps) {
  const { id: userId } = useMe();
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<MyAdFilter>("all");
  const search = useDebounced(text, 300);
  const list = usePagedList(adKeys.mine(userId, search, filter), (cursor, signal) =>
    fetchMyAds(userId, search, filter, cursor, signal),
  );
  return (
    <BrowseAndPanel
      page={page}
      views={views}
      panel={panel}
      onClosePanel={onClosePanel}
      search={<SearchField label="Search my ads" value={text} onChange={setText} />}
      filters={{
        count: filter === "all" ? 0 : 1,
        onClear: () => setFilter("all"),
        body: <RadioList label="Status" options={FILTERS} value={filter} onChange={setFilter} />,
      }}
    >
      <PagedListView
        list={list}
        keyOf={(ad) => ad.id}
        isGrid
        empty={
          search || filter !== "all"
            ? noMatch("ads", () => {
                setText("");
                setFilter("all");
              })
            : {
                icon: "bullhorn-outline",
                tone: "blue",
                title: "No ads yet",
                text: "Show a product or service to pharmacy professionals across Ghana.",
                action: onCreate && { label: "Create an ad", icon: "plus", onPress: onCreate },
              }
        }
        renderItem={(ad) => (
          <AdCard
            ad={ad}
            tag={<StatusTag of="ad" value={ad.status} />}
            note={`${ad.plan.days} days, ${moneyText(ad.plan.price)}`}
            foot={footOf(ad)}
            isSelected={ad.id === openId}
            href={`/ads/record?view=mine&id=${ad.id}` as Href}
          />
        )}
      />
    </BrowseAndPanel>
  );
}
