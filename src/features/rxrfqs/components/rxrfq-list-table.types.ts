import type { RxRfqCardData } from "@/features/rxrfqs/types/rxrfqs.types";

export interface RxRfqListTableProps {
  rfqs: RxRfqCardData[];
  /** Same handler the card list gets as `onCardPress`. */
  onRowPress: (id: string) => void;
  /** Id of the RxRFQ open in the side panel; its row is highlighted. */
  selectedId?: string | null;
  /** Mirrors RxRfqListContainer's `isCreatorView` (shows the Responses column). */
  isCreatorView?: boolean;
  /** True while the store is fetching. */
  loading?: boolean;
  /** Shown when `rfqs` is empty. */
  emptyMessage: string;
}
