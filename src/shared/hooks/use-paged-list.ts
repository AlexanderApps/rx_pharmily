import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { AppError, toAppError } from "@/lib/app-error";
import type { Cursor, Page } from "@/lib/pages";

export interface PagedList<T> {
  items: T[];
  /** First load, nothing to show yet. */
  isLoading: boolean;
  /** Nothing could be shown. */
  error: AppError | null;
  /** The next page failed. Offer retryMore below the rows. */
  moreError: AppError | null;
  /** A refresh failed, so the rows shown may be out of date. */
  refreshError: AppError | null;
  hasMore: boolean;
  isLoadingMore: boolean;
  /** Someone asked for it again. Not while it looks for news by itself. */
  isRefreshing: boolean;
  /** For scrolling. Does nothing after a failed page, or it would ask without end. */
  loadMore: () => void;
  retryMore: () => void;
  refresh: () => void;
}

/** Every list that can grow uses this: 30 rows, then more as you scroll. */
export function usePagedList<T, C = Cursor>(
  key: QueryKey,
  fetchPage: (cursor: C | null, signal: AbortSignal) => Promise<Page<T, C>>,
  options: { enabled?: boolean; refetchInterval?: number } = {},
): PagedList<T> {
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam as C | null, signal),
    initialPageParam: null as C | null,
    getNextPageParam: (page) => page.next,
    ...options,
  });
  const { data, error, fetchNextPage, refetch, hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError } =
    query;

  const items = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);

  const retryMore = useCallback(() => {
    if (hasNextPage && !isFetching) void fetchNextPage();
  }, [hasNextPage, isFetching, fetchNextPage]);
  const loadMore = useCallback(() => {
    if (!isFetchNextPageError) retryMore();
  }, [isFetchNextPageError, retryMore]);
  const [isAsked, setIsAsked] = useState(false);
  const refresh = useCallback(() => {
    setIsAsked(true);
    void refetch().finally(() => setIsAsked(false));
  }, [refetch]);

  // With no connection a request waits instead of failing, so say so here.
  const isWaiting = query.isPending && query.fetchStatus === "paused";
  const failure = isWaiting ? new AppError("offline", "Waiting for a connection") : error ? toAppError(error) : null;
  return {
    items,
    isLoading: query.isPending && query.fetchStatus === "fetching",
    error: data ? null : failure,
    moreError: isFetchNextPageError ? failure : null,
    refreshError: data && !isFetchNextPageError ? failure : null,
    hasMore: hasNextPage,
    isLoadingMore: isFetchingNextPage,
    isRefreshing: isAsked && isFetching && !isFetchingNextPage && !query.isPending,
    loadMore,
    retryMore,
    refresh,
  };
}
