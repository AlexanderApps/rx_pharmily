import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { PropsWithChildren } from "react";
import { AppError } from "@/lib/app-error";
import type { Cursor, Page } from "@/lib/pages";
import { usePagedList } from "./use-paged-list";

const FIRST: Page<string> = { items: ["a", "b"], next: { createdAt: "2026-12-01", id: "b" } };
const LAST: Page<string> = { items: ["c"], next: null };

async function setup(fetchPage: jest.Mock<Promise<Page<string>>, [Cursor | null, AbortSignal]>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => usePagedList(["test"], fetchPage), { wrapper });
  return result;
}

afterEach(() => onlineManager.setOnline(true));

it("loads a page, then the next one from where it ended", async () => {
  const fetchPage = jest.fn(async (cursor: Cursor | null, _signal: AbortSignal) => (cursor ? LAST : FIRST));
  const list = await setup(fetchPage);
  await waitFor(() => expect(list.current.items).toEqual(["a", "b"]));
  expect(list.current.hasMore).toBe(true);

  await act(async () => list.current.loadMore());
  await waitFor(() => expect(list.current.items).toEqual(["a", "b", "c"]));
  expect(fetchPage.mock.calls[1][0]).toEqual(FIRST.next);
  expect(list.current.hasMore).toBe(false);
});

it("says when the first load fails, instead of showing an empty list", async () => {
  const list = await setup(jest.fn().mockRejectedValue(new AppError("not-allowed", "denied")));
  await waitFor(() => expect(list.current.error?.kind).toBe("not-allowed"));
  expect(list.current.isLoading).toBe(false);
});

it("keeps the rows when a later page fails, and only asks again on request", async () => {
  const fetchPage = jest
    .fn()
    .mockResolvedValueOnce(FIRST)
    .mockRejectedValueOnce(new AppError("offline", "gone"))
    .mockResolvedValueOnce(LAST);
  const list = await setup(fetchPage);
  await waitFor(() => expect(list.current.items).toHaveLength(2));

  await act(async () => list.current.loadMore());
  await waitFor(() => expect(list.current.moreError?.kind).toBe("offline"));
  expect(list.current.items).toEqual(["a", "b"]);
  expect(list.current.error).toBeNull();

  await act(async () => list.current.loadMore());
  expect(fetchPage).toHaveBeenCalledTimes(2);

  await act(async () => list.current.retryMore());
  await waitFor(() => expect(list.current.items).toEqual(["a", "b", "c"]));
});

it("says it is offline rather than loading forever", async () => {
  onlineManager.setOnline(false);
  const list = await setup(jest.fn());
  await waitFor(() => expect(list.current.error?.kind).toBe("offline"));
  expect(list.current.isLoading).toBe(false);
});
