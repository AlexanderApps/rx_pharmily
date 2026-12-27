import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { adKeys, LIST_COLUMNS, toListItem, type AdListItem, type ListRow } from "./api";

/** One that shows outside RxAds too, where people read it without opening it. */
export interface LiveAd extends AdListItem {
  text: string;
}

const LOOK_AGAIN = 5 * 60_000;
/** Far more than anyone sees in one visit. */
const MOST = 200;

/** Every ad that is on air, newest first. */
export async function fetchLiveAds(signal: AbortSignal): Promise<LiveAd[]> {
  const rows = await run<(ListRow & { text: string })[]>(
    "live ads",
    supabase
      .from("ads")
      .select(`${LIST_COLUMNS}, text, advertiser:profiles!advertiser_id(full_name)`)
      .eq("status", "approved")
      .is("deleted_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(MOST)
      .abortSignal(signal)
      .overrideTypes<(ListRow & { text: string })[], { merge: false }>(),
  );
  return rows.map((row) => ({ ...toListItem(row), text: row.text.trim() }));
}

/**
 * The featured ones first. Each of the two groups starts somewhere else, by a number from 0
 * to 1, so that the same ad isn't always the first one everybody sees.
 */
export function inTurn<T extends { isFeatured: boolean }>(ads: T[], start: number): T[] {
  const turned = (group: T[]) => {
    const first = Math.floor(start * group.length);
    return [...group.slice(first), ...group.slice(0, first)];
  };
  return [...turned(ads.filter((ad) => ad.isFeatured)), ...turned(ads.filter((ad) => !ad.isFeatured))];
}

// Once for each visit, so the ads keep their places while someone looks around.
const START = Math.random();

/** For Home. Empty for someone who can't see RxAds. */
export function useLiveAds(): { ads: LiveAd[]; isLoading: boolean } {
  const { features } = useMe();
  const { data, isLoading } = useQuery({
    queryKey: [...adKeys.all, "live"],
    queryFn: async ({ signal }) => inTurn(await fetchLiveAds(signal), START),
    enabled: features.includes("Ads"),
    refetchInterval: LOOK_AGAIN,
  });
  return { ads: data ?? [], isLoading };
}
