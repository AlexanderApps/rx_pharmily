import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { supabase } from "@/lib/supabase";
import { toast } from "@/shared/hooks/use-toast";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { countNewNotices, EVERYTHING, fetchHiddenKinds, fetchNotices, markAllRead, markRead, removeNotice, type NoticeFilter } from "./api";

const KEY = ["notices"] as const;

export const hiddenKindsKey = (userId: string) => [...KEY, "hidden", userId];

export function useHiddenKinds() {
  const { id: userId } = useMe();
  return useQuery({ queryKey: hiddenKindsKey(userId), queryFn: ({ signal }) => fetchHiddenKinds(userId, signal) });
}

/** The bell, the list and the switches. */
export function useRefreshNotices() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: KEY });
}

/** The list, how many are new, and marking them read. The bell and the page share it. */
export function useNotices(filter: NoticeFilter = EVERYTHING) {
  const { id: userId } = useMe();
  const refresh = useRefreshNotices();
  const hidden = useHiddenKinds();
  const kinds = hidden.data;
  const list = usePagedList(
    [...KEY, "list", userId, kinds, filter],
    (cursor, signal) => fetchNotices(userId, kinds ?? [], filter, cursor, signal),
    { enabled: !!kinds },
  );
  const count = useQuery({
    queryKey: [...KEY, "count", userId, kinds],
    queryFn: ({ signal }) => countNewNotices(userId, kinds ?? [], signal),
    enabled: !!kinds,
  });

  const readOne = useMutation({ mutationFn: markRead, onSuccess: refresh });
  const remove = useMutation({
    mutationFn: removeNotice,
    onSuccess: refresh,
    onError: () => toast.error("Couldn't remove it"),
  });
  const readAll = useMutation({
    mutationFn: () => markAllRead(userId),
    onSuccess: refresh,
    onError: () => toast.error("Couldn't mark them read"),
  });

  return {
    // The settings come first. Until they are here the list waits, and their failure is its failure.
    list: kinds
      ? list
      : {
          ...list,
          isLoading: hidden.isFetching,
          error: hidden.error ? toAppError(hidden.error) : null,
          refresh: () => void hidden.refetch(),
        },
    newCount: count.data ?? 0,
    readOne: readOne.mutate,
    readAll: () => readAll.mutate(),
    remove: remove.mutateAsync,
  };
}

/** New ones appear by themselves, on every device this person has open. Once, in the frame. */
export function useLiveNotices(): void {
  const { id: userId } = useMe();
  const client = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`notices:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => void client.invalidateQueries({ queryKey: KEY }),
      )
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [client, userId]);
}
