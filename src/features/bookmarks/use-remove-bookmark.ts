import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import type { Cursor, Page } from "@/lib/pages";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { toast } from "@/shared/hooks/use-toast";
import { bookmarkKeys, type BookmarkItem } from "./api";

type Pages = InfiniteData<Page<BookmarkItem>, Cursor | null>;

/** Takes one off the list at once. It comes back when that fails, or with "Undo". */
export function useRemoveBookmark(): (item: BookmarkItem) => Promise<void> {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: bookmarkKeys.all(userId) });

  const putBack = async (item: BookmarkItem) => {
    try {
      await run(
        "put bookmark back",
        supabase.from("bookmarks").insert({
          user_id: userId,
          content_type: item.type,
          content_id: item.contentId,
          code: item.code ?? null,
          title: item.title,
          subtitle: item.who || null,
          // In its old place.
          created_at: item.savedAt,
        }),
      );
    } catch {
      toast.error("Bookmark not saved");
    }
    await refresh();
  };

  return async (item) => {
    client.setQueriesData<Pages>({ queryKey: [...bookmarkKeys.all(userId), "list"] }, (old) =>
      old && {
        ...old,
        pages: old.pages.map((page) => ({ ...page, items: page.items.filter((one) => one.id !== item.id) })),
      },
    );
    try {
      await run("remove bookmark", supabase.from("bookmarks").delete().eq("id", item.id));
      toast.success("Bookmark removed", { label: "Undo", onPress: () => void putBack(item) });
    } catch {
      toast.error("Bookmark not removed");
    }
    await refresh();
  };
}
