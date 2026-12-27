import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import type { Owner } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

export interface MyRating {
  score: number;
  comment: string;
}

export const myRatingKey = ({ type, id }: Owner, userId: string) => ["my-rating", type, id, userId];

const mine = ({ type, id }: Owner, userId: string) => ({ entity_type: type, entity_id: id, rated_by: userId });

/** What this person gave them before. Null when they didn't yet. */
export function useMyRating(target: Owner) {
  const { id: userId } = useMe();
  return useQuery({
    queryKey: myRatingKey(target, userId),
    queryFn: async ({ signal }): Promise<MyRating | null> => {
      const row = await run<{ score: number; comment: string | null } | null>(
        "my rating",
        supabase.from("ratings").select("score, comment").match(mine(target, userId)).abortSignal(signal).maybeSingle(),
      );
      return row && { score: row.score, comment: row.comment ?? "" };
    },
  });
}

/** Everyone gives one. Rating again takes the place of the first. */
export async function saveRating(target: Owner, userId: string, { score, comment }: MyRating): Promise<void> {
  await run(
    "save rating",
    supabase
      .from("ratings")
      .upsert({ ...mine(target, userId), score, comment: comment.trim() || null }, { onConflict: "entity_type,entity_id,rated_by" }),
  );
}

export async function removeRating(target: Owner, userId: string): Promise<void> {
  await run("remove rating", supabase.from("ratings").delete().match(mine(target, userId)));
}
