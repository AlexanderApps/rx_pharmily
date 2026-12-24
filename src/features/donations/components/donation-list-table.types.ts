import type { DonationCardData } from "@/features/donations/types/donation.types";

export interface DonationListTableProps {
  donations: DonationCardData[];
  /** Same handler the card list gets as `onCardPress`. */
  onRowPress: (id: string) => void;
  /** True while the store is fetching. */
  loading?: boolean;
  /** Shown when `donations` is empty. */
  emptyMessage: string;
}
