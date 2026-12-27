import type { ReactElement } from "react";
import { FlatList, Platform, RefreshControl, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import type { PagedList } from "@/shared/hooks/use-paged-list";
import { useTheme } from "@/shared/theme/use-theme";
import { Banner } from "./banner";
import { ListEnd } from "./list-end";
import { RowsSkeleton } from "./skeleton";
import { ErrorView, StateView, type StateViewProps } from "./state-view";

// Only a browser understands it.
const FULL_ROW = { gridColumn: "1 / -1" } as object;

// How close to the end the next rows are asked for, in screens.
const AHEAD = 0.6;

interface PagedListViewProps<T> {
  list: PagedList<T>;
  keyOf: (item: T) => string;
  renderItem: (item: T) => ReactElement;
  /** Nothing to show, and what to do about it. */
  empty: StateViewProps;
  /** Scrolls away with the rows, on phones. */
  header?: ReactElement;
  /** Under the last row, once they are all there. */
  footer?: ReactElement;
  /** Cards side by side on a PC. */
  isGrid?: boolean;
  /** One narrow column of cards in the middle of a PC, for things to read. */
  isFeed?: boolean;
  /** Rows from edge to edge on phones too, such as notifications. */
  isFlat?: boolean;
  /** How many there are, when an item stands for several, such as a month. */
  count?: number;
  /** Room at the bottom for a floating button. */
  hasFloatingButton?: boolean;
}

/** A list that takes care of loading, empty, failed, refreshing and loading more. */
export function PagedListView<T>({ list, keyOf, renderItem, empty, header, footer, isGrid = false, isFeed = false, isFlat = false, count, hasFloatingButton }: PagedListViewProps<T>) {
  const { colors } = useTheme();
  const { items, isLoading, error } = list;
  // The cards are laid out by the browser, which has to know them all. They come 30 at a time.
  const isWebGrid = isGrid && Platform.OS === "web";

  // With every card there from the start, the list itself doesn't notice that the end is near.
  const watchEnd = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const left = contentSize.height - contentOffset.y - layoutMeasurement.height;
    if (left < layoutMeasurement.height * AHEAD) list.loadMore();
  };

  return (
    <FlatList
      data={items}
      keyExtractor={keyOf}
      renderItem={({ item }) => renderItem(item)}
      className="flex-1"
      disableVirtualization={isWebGrid}
      initialNumToRender={isWebGrid ? Math.max(items.length, 10) : undefined}
      contentContainerClassName={`${isFlat ? "" : "gap-2.5 px-4 web:md:px-0"} ${isGrid ? "web:md:grid web:md:grid-cols-[repeat(auto-fill,minmax(210px,1fr))] web:md:gap-3 web:md:p-px" : isFeed ? "web:md:w-full web:md:max-w-[622px] web:md:gap-3.5 web:md:self-center web:md:px-px" : "web:md:gap-0"} ${hasFloatingButton ? "pb-24 web:md:pb-0" : "pb-4 web:md:pb-0"}`}
      keyboardShouldPersistTaps="handled"
      onEndReached={isWebGrid ? undefined : list.loadMore}
      onEndReachedThreshold={AHEAD}
      onScroll={isWebGrid ? watchEnd : undefined}
      scrollEventThrottle={100}
      refreshControl={
        <RefreshControl
          refreshing={list.isRefreshing}
          onRefresh={list.refresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      ListHeaderComponent={
        header || list.refreshError ? (
          <View className={isFeed ? "gap-3.5" : "gap-2.5"}>
            {header}
            {list.refreshError ? (
              <Banner
                tone="grey"
                icon="wifi-off"
                title="Couldn't refresh."
                text="These may be out of date."
                action={{ label: "Retry", onPress: list.refresh }}
              />
            ) : null}
          </View>
        ) : null
      }
      ListEmptyComponent={
        isLoading ? <RowsSkeleton hasTile={isGrid || isFlat} /> : error ? <ErrorView error={error} onRetry={list.refresh} /> : <StateView {...empty} />
      }
      ListFooterComponentStyle={isGrid ? FULL_ROW : undefined}
      ListHeaderComponentStyle={isGrid ? FULL_ROW : undefined}
      ListFooterComponent={
        items.length ? (
          <>
            <ListEnd list={list} count={count ?? items.length} />
            {list.hasMore ? null : footer}
          </>
        ) : null
      }
    />
  );
}
