import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";
import type { Page } from "@/lib/pages";

/** The one to open after this one is decided: the one under it, or else the one over it. */
export function nextAfter<T>(items: T[], isThis: (item: T) => boolean): T | undefined {
  const index = items.findIndex(isThis);
  return index < 0 ? items[0] : (items[index + 1] ?? items[index - 1]);
}

/** Takes one out of a list at once, before the server has been asked again. */
export function takeOut<T>(client: QueryClient, queryKey: QueryKey, isThis: (item: T) => boolean): void {
  client.setQueryData<InfiniteData<Page<T, unknown>>>(
    queryKey,
    (data) => data && { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.filter((item) => !isThis(item)) })) },
  );
}
