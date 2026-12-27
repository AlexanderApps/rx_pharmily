import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { BOOKMARK_SECTIONS } from "@/features/bookmarks/api";
import { fetchAvailable, fetchDonationsById } from "@/features/donations/api";
import { fetchMarket as fetchSearches } from "@/features/mediscope/api";
import { fetchJobs } from "@/features/rxjobs/api";
import { fetchMarket as fetchRequests } from "@/features/rxrfqs/api";
import { toAppError } from "@/lib/app-error";
import { useDebounced } from "@/shared/hooks/use-debounced";
import type { Feature } from "@/shared/layout/nav";
import { AppTile } from "@/shared/ui/app-label";
import { SearchField } from "@/shared/ui/search-field";
import { Sheet } from "@/shared/ui/sheet";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { linkDonation, linkJob, linkRequest, linkSearch } from "./linked";
import { bookmarkType } from "./linked-card";
import type { Linked, LinkedType } from "./types/chat.types";

interface Section {
  type: LinkedType;
  feature: Feature;
  /** The first thirty that are open, by what was typed. */
  find: (text: string, signal: AbortSignal) => Promise<Linked[]>;
}

const SECTIONS: Section[] = [
  {
    type: "rfq",
    feature: "RxRFQ",
    find: async (text, signal) => (await fetchRequests(text, { regions: [], categories: [] }, null, signal)).items.map(linkRequest),
  },
  {
    type: "mediscope",
    feature: "MediScope",
    find: async (text, signal) => (await fetchSearches(text, [], null, signal)).items.map(linkSearch),
  },
  {
    type: "donation",
    feature: "Donations",
    find: async (text, signal) => {
      const { items } = await fetchAvailable(text, { regions: [], categories: [], months: 0 }, null, signal);
      const ids = [...new Set(items.map((item) => item.donationId))];
      return ids.length ? (await fetchDonationsById(ids, signal)).map(linkDonation) : [];
    },
  },
  {
    type: "job",
    feature: "Jobs",
    find: async (text, signal) =>
      (await fetchJobs(text, { types: [], categories: [], isNeededNow: false }, null, signal)).items.map(linkJob),
  },
];

const nameOf = (type: LinkedType) => BOOKMARK_SECTIONS[bookmarkType(type)].label;

/** A request, search, donation or job to put in a message. Only the open ones. */
export function RecordPicker({ onPick, onClose }: { onPick: (linked: Linked) => void; onClose: () => void }) {
  const me = useMe();
  const sections = SECTIONS.filter(({ feature }) => me.features.includes(feature));
  const [type, setType] = useState(sections[0]?.type ?? "rfq");
  const [typed, setTyped] = useState("");
  const text = useDebounced(typed.trim(), 300);
  const section = sections.find((one) => one.type === type);
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["records-to-send", type, text],
    queryFn: ({ signal }) => section?.find(text, signal) ?? [],
    placeholderData: (before, query) => (query?.queryKey[1] === type ? keepPreviousData(before) : undefined),
  });
  return (
    <Sheet title="Add a record" note="They open it from your message." isOpen onClose={onClose} isTall isWide>
      <View className="gap-3 px-4 pb-1 pt-1 web:md:px-5">
        <ViewTabs
          label="Section"
          views={sections.map((one) => ({ value: one.type, label: nameOf(one.type) }))}
          value={type}
          onChange={setType}
          isTight
        />
        <SearchField label={`Search ${nameOf(type)}`} value={typed} onChange={setTyped} />
      </View>
      {data ? (
        data.length ? (
          data.map((linked) => (
            <Tappable
              key={linked.id}
              onPress={() => onPick(linked)}
              className="min-h-[62px] flex-row items-center gap-3 px-4 py-2.5 web:md:px-5"
              tapClassName="hover:bg-sunken active:bg-sunken"
            >
              <AppTile app={linked.type} size={36} />
              <View className="min-w-0 flex-1">
                <Text kind="strong" numberOfLines={1}>
                  {linked.title}
                </Text>
                <Text kind="help" tone="faint" numberOfLines={1}>
                  {[linked.code, linked.subtitle].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </Tappable>
          ))
        ) : (
          <Text tone="faint" className="px-4 py-3 web:md:px-5">
            {text ? `Nothing open matches “${text}”.` : "Nothing is open here now."}
          </Text>
        )
      ) : error ? (
        <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
      ) : isPending ? (
        <RowsSkeleton hasTile />
      ) : null}
    </Sheet>
  );
}
