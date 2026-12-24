import type { Ad } from "@/features/ads/types/ads.types";

export interface AdModerationTableProps {
  ads: Ad[];
  onRowPress: (id: string) => void;
  /** Id of the ad open in the side panel; its row is highlighted. */
  selectedId?: string | null;
  emptyMessage: string;
}
