import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { useDebounced } from "@/shared/hooks/use-debounced";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { noMatch } from "@/shared/ui/list-head";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { BOOKMARK_SECTIONS, bookmarkKeys, fetchBookmarks, sectionHref, type BookmarkItem } from "./api";
import { BookmarkCard, BookmarkRow } from "./bookmark-row";
import type { BookmarkContentType } from "./types/bookmarks.types";
import { useBookmarkedRecord } from "./use-bookmarked-record";
import { useRemoveBookmark } from "./use-remove-bookmark";

type Shown = BookmarkContentType | "all";

const TYPES = Object.keys(BOOKMARK_SECTIONS) as BookmarkContentType[];
const TABS: { value: Shown; label: string }[] = [
  { value: "all", label: "All" },
  ...TYPES.map((value) => ({ value, label: BOOKMARK_SECTIONS[value].label })),
];

/**
 * /bookmarks is the list, and /bookmarks/record the same with one open beside it on a PC. A
 * phone opens each one in its own section.
 */
export function BookmarksScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const isPhone = useLayout() === "phone";
  const { id, type: asked } = useLocalSearchParams<{ id?: string; type?: string }>();
  const type = TYPES.find((one) => one === asked);
  if (isPhone && isOnRecord) return <Redirect href={type && id ? sectionHref(type, id) : ("/bookmarks" as Href)} />;
  if (!isPhone && !isOnRecord) return <Redirect href={"/bookmarks/record" as Href} />;
  return isPhone ? (
    <ListAndRecord {...FRAME} list={<BookmarkList />} record={null} isOnRecord={false} />
  ) : (
    <WithRecord type={type} id={id} />
  );
}

const FRAME = {
  page: { title: "Bookmarks" },
  listLabel: "Bookmarks",
  nothingPicked: { icon: "bookmark-outline", title: "Pick a bookmark", text: "It opens here, beside the list." },
} as const;

function WithRecord({ type, id }: { type?: BookmarkContentType; id?: string }) {
  const { record, state } = useBookmarkedRecord(type, id);
  return (
    <ListAndRecord {...FRAME} list={<BookmarkList openId={id} />} record={record} recordState={state} isOnRecord />
  );
}

function BookmarkList({ openId }: { openId?: string }) {
  const { id: userId } = useMe();
  const isPhone = useLayout() === "phone";
  const remove = useRemoveBookmark();
  const [text, setText] = useState("");
  const [shown, setShown] = useState<Shown>("all");
  const search = useDebounced(text, 300);
  const type = shown === "all" ? null : shown;
  const list = usePagedList(bookmarkKeys.list(userId, search, type), (cursor, signal) =>
    fetchBookmarks(userId, search, type, cursor, signal),
  );

  const renderItem = (item: BookmarkItem) => {
    const onRemove = () => void remove(item);
    if (isPhone) {
      return <BookmarkCard item={item} href={item.isGone ? undefined : sectionHref(item.type, item.contentId)} onRemove={onRemove} />;
    }
    return (
      <BookmarkRow
        item={item}
        href={item.isGone ? undefined : (`/bookmarks/record?type=${item.type}&id=${item.contentId}` as Href)}
        isSelected={item.contentId === openId}
        onRemove={onRemove}
      />
    );
  };

  return (
    <>
      <View className="gap-3 px-4 py-3 web:md:flex-col-reverse web:md:border-b web:md:border-line web:md:px-3">
        <SearchField label="Search bookmarks" value={text} onChange={setText} />
        <ViewTabs label="Section" views={TABS} value={shown} onChange={setShown} isTight />
      </View>
      <PagedListView
        list={list}
        keyOf={(item) => item.id}
        empty={
          search || type
            ? noMatch("bookmarks", () => {
                setText("");
                setShown("all");
              })
            : {
                icon: "bookmark-outline",
                tone: "blue",
                title: "No bookmarks yet",
                text: "Press the bookmark on a request, search, donation or job to keep it here.",
                action: { label: "See the RxRFQs", onPress: () => router.push("/rfqs" as Href) },
              }
        }
        renderItem={renderItem}
      />
    </>
  );
}
