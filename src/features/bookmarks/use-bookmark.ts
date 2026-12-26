import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { toast } from "@/shared/hooks/use-toast";
import type { BookmarkContentType, BookmarkDisplayInfo } from "./types/bookmarks.types";

/** Whether one record is bookmarked, and the switch for it. It changes at once and goes back if saving fails. */
export function useBookmark(type: BookmarkContentType, id: string, info: BookmarkDisplayInfo) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const key = ["bookmarks", userId, type, id];

  const { data: isOn = false } = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const rows = await run<{ id: string }[]>(
        "bookmark",
        supabase
          .from("bookmarks")
          .select("id")
          .eq("user_id", userId)
          .eq("content_type", type)
          .eq("content_id", id)
          .limit(1)
          .abortSignal(signal),
      );
      return rows.length > 0;
    },
    enabled: !!id,
  });

  const change = useMutation({
    mutationFn: async (next: boolean) => {
      const { code = null, title, subtitle = null, status = null } = info;
      await run(
        next ? "add bookmark" : "remove bookmark",
        next
          ? supabase
              .from("bookmarks")
              .insert({ user_id: userId, content_type: type, content_id: id, code, title, subtitle, status })
          : supabase.from("bookmarks").delete().eq("user_id", userId).eq("content_type", type).eq("content_id", id),
      );
    },
    onMutate: async (next) => {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData(key, next);
    },
    onError: (_error, next) => {
      client.setQueryData(key, !next);
      toast.error(next ? "Bookmark not saved" : "Bookmark not removed");
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["bookmarks", userId] }),
  });

  const toggle = () => {
    const next = !isOn;
    change.mutate(next, {
      onSuccess: () => toast.success(next ? "Bookmarked" : "Bookmark removed", { label: "Undo", onPress: () => change.mutate(!next) }),
    });
  };
  return { isOn, toggle };
}
