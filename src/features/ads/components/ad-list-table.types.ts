import type { Ad } from "@/features/ads/types/ads.types";

export interface AdListTableProps {
  ads: Ad[];
  /** Same handler the card list uses to open an ad. */
  onRowPress: (id: string) => void;
  /** Id of the ad open in the side panel; its row is highlighted. */
  selectedId?: string | null;
  /** Edit is offered for pending and rejected ads only, as on the card. */
  onEdit: (ad: Ad) => void;
  onDelete: (ad: Ad) => void;
  /** True while the store is fetching. */
  loading?: boolean;
  /** Shown when `ads` is empty. */
  emptyMessage: string;
}
