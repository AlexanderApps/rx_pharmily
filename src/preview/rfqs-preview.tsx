import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { toast } from "@/shared/hooks/use-toast";
import type { PagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { Button } from "@/shared/ui/button";
import { DetailRows } from "@/shared/ui/detail-rows";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import { StateView } from "@/shared/ui/state-view";
import { Cell, HeadCell, TableBox, TableHead, TableRow } from "@/shared/ui/table";
import { Text } from "@/shared/ui/text";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { Verified } from "@/shared/ui/verified";
import { ViewTabs } from "@/shared/ui/view-tabs";

const HOUR = 60 * 60 * 1000;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function listOf<T>(items: T[]): PagedList<T> {
  const nothing = () => {};
  return {
    items,
    isLoading: false,
    error: null,
    moreError: null,
    refreshError: null,
    hasMore: false,
    isLoadingMore: false,
    isRefreshing: false,
    loadMore: nothing,
    retryMore: nothing,
    refresh: nothing,
  };
}

const RFQS = [
  { id: "RFQ-0240", title: "Quarterly antibiotics restock", facility: "Ridgeview Pharmacy", town: "East Legon", end: "Tomorrow, 5 pm", isSoon: true },
  { id: "RFQ-0243", title: "Antimalarials for the rainy season", facility: "Savannah Care Pharmacy", town: "Tamale", end: "31 Dec" },
  { id: "RFQ-0245", title: "Vaccines, first quarter", facility: "Volta Community Clinic", town: "Ho", end: "4 Jan" },
  { id: "RFQ-0247", title: "Paracetamol syrup 120 mg/5 ml", facility: "Savannah Care Pharmacy", town: "Tamale", end: "12 Jan" },
  { id: "RFQ-0248", title: "Diabetes care, monthly", facility: "Lakeside Pharmacy", town: "Kumasi", end: "14 Jan" },
  { id: "RFQ-0250", title: "Wound dressings and gloves", facility: "Harbour Chemists", town: "Tema", end: "15 Jan" },
  { id: "RFQ-0251", title: "Hypertension, slow movers", facility: "Ridgeview Pharmacy", town: "East Legon", end: "18 Jan" },
  { id: "RFQ-0253", title: "Eye and ear drops", facility: "Lakeside Pharmacy", town: "Kumasi", end: "20 Jan" },
];

const ITEMS: [string, string, string, string][] = [
  ["Amoxicillin 500 mg caps", "120", "Box of 100", "Yes"],
  ["Amoxicillin/clavulanate 625 mg", "80", "Box of 14", "Yes"],
  ["Azithromycin 500 mg tabs", "60", "Box of 3", "Yes"],
  ["Ceftriaxone 1 g injection", "200", "Vial", "No"],
  ["Ciprofloxacin 500 mg tabs", "90", "Box of 10", "Yes"],
  ["Clarithromycin 500 mg tabs", "40", "Box of 14", "Yes"],
  ["Doxycycline 100 mg caps", "75", "Box of 100", "Yes"],
  ["Gentamicin 80 mg/2 ml", "150", "Ampoule", "No"],
];

type View3 = "market" | "requests" | "quotes";

/** Both /rfqs and /rfqs/record show this. The frame decides what a phone gets. */
export function RfqsPreview({ isOnRecord }: { isOnRecord: boolean }) {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [view, setView] = useState<View3>("market");
  const [text, setText] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [now] = useState(() => Date.now());
  const rows = view === "quotes" ? [] : RFQS.filter((row) => row.title.toLowerCase().includes(text.trim().toLowerCase()));
  const open = RFQS.find((row) => row.id === id);

  return (
    <ListAndRecord
      page={{
        title: "RxRFQs",
        back: undefined,
        actions: [
          { label: "New RxRFQ", icon: "plus", hasIcon: true, kind: "main", onPhone: "floating", onPress: () => router.push("/preview/rfqs/new" as Href) },
        ],
      }}
      listLabel="Requests"
      listHeader={
        <>
          <SearchField label="Search medicine or facility" value={text} onChange={setText} />
          <ViewTabs<View3>
            label="Show"
            value={view}
            onChange={setView}
            views={[
              { value: "market", label: "Market" },
              { value: "requests", label: "My requests" },
              { value: "quotes", label: "My quotes" },
            ]}
          />
        </>
      }
      list={
        <PagedListView
          list={listOf(rows)}
          keyOf={(row) => row.id}
          hasFloatingButton
          empty={
            text
              ? { icon: "filter-remove-outline", title: "No requests match", text: `Nothing has “${text.trim()}” in its name.`, action: { label: "Clear search", kind: "outline", onPress: () => setText("") } }
              : { icon: "file-document-outline", tone: "blue", title: "No quotes yet", text: "Quotes you send will show here.", action: { label: "See the market", onPress: () => setView("market") } }
          }
          renderItem={(row) => (
            <ListRow
              top={row.id}
              title={row.title}
              note={`${row.facility} · 8 items`}
              end={row.end}
              isSoon={row.isSoon}
              isSelected={row.id === id}
              href={`/preview/rfqs/record?id=${row.id}` as Href}
            />
          )}
        />
      }
      isOnRecord={isOnRecord}
      nothingPicked={{ icon: "file-document-outline", title: "Pick a request", text: "It opens here, beside the list." }}
      recordState={isOnRecord && !open ? <StateView icon="file-search-outline" title="This RxRFQ is gone" text="It was deleted, or it was never shared with your facility." action={{ label: "Back to RxRFQs", kind: "outline", onPress: () => router.replace("/preview/rfqs" as Href) }} /> : undefined}
      record={
        open
          ? {
              code: open.id,
              title: open.title,
              place: `${open.facility}, ${open.town}`,
              when: "Posted 2 hours ago",
              actions: [
                { label: "Share", icon: "share-outline", kind: "icon", onPress: () => toast.success("Link copied") },
                {
                  label: isSaved ? "Remove bookmark" : "Bookmark",
                  icon: isSaved ? "bookmark" : "bookmark-outline",
                  kind: "icon",
                  isOn: isSaved,
                  onPress: () => {
                    setIsSaved(!isSaved);
                    toast.success(isSaved ? "Bookmark removed" : "Bookmarked", { label: "Undo", onPress: () => setIsSaved(isSaved) });
                  },
                },
                { label: "Message", icon: "chat-outline", kind: "icon", onPhone: "bar", onPress: () => {} },
                {
                  label: "Send quote",
                  icon: "send-outline",
                  kind: "main",
                  busyLabel: "Sending quote",
                  onPress: async () => {
                    await wait(1500);
                    toast.error("Quote not sent", { label: "Try again", onPress: () => toast.success(`Quote sent to ${open.facility}`) });
                  },
                },
              ],
              aside: (
                <>
                  <TimeLeftBanner deadline={new Date(now + (open.isSoon ? 24 : 200) * HOUR)} />
                  <DetailRows
                    details={[
                      { icon: "truck-outline", label: "Delivery", value: "15 Jan 2027" },
                      { icon: "shield-check-outline", label: "Shelf life", value: "12 months or more" },
                      { icon: "cash", label: "Currency", value: "GHS" },
                      { icon: "comment-outline", label: "Quotes so far", value: "3" },
                    ]}
                  />
                  <View className="gap-2">
                    <Text kind="strong">Your price list</Text>
                    <Text tone="quiet">6 of the 8 items match your list, so most of the quote can be filled in for you.</Text>
                    <Button kind="tint" label="Start from price list" />
                  </View>
                  <View className="gap-1">
                    <Text kind="strong">{open.facility}</Text>
                    <Verified label="Verified facility" />
                  </View>
                </>
              ),
              body: <Items />,
            }
          : null
      }
    />
  );
}

function Items() {
  const number = { width: 80, isEnd: true };
  return (
    <>
      <View className="hidden web:md:flex">
        <TableBox label="Items">
          <TableHead>
            <HeadCell label="Item" />
            <HeadCell label="Quantity" {...number} />
            <HeadCell label="Unit" width={96} />
            <HeadCell label="Alternatives" width={96} />
          </TableHead>
          {ITEMS.map(([name, quantity, unit, alternatives], index) => (
            <TableRow key={name} isLast={index === ITEMS.length - 1}>
              <Cell>{name}</Cell>
              <Cell {...number}>{quantity}</Cell>
              <Cell width={96}>{unit}</Cell>
              <Cell width={96}>{alternatives}</Cell>
            </TableRow>
          ))}
        </TableBox>
      </View>
      <View className="gap-2 web:md:hidden">
        <Text kind="label" tone="quiet">
          Items ({ITEMS.length})
        </Text>
        <DetailRows details={ITEMS.map(([label, value]) => ({ label, value }))} />
      </View>
      <View className="gap-1">
        <Text kind="strong">Terms</Text>
        <Text tone="quiet">Deliver in one shipment with batch certificates. Invoice on delivery, payment within 30 days.</Text>
      </View>
    </>
  );
}
