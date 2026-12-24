import type { RxLinkRequest } from "@/features/rxlink/types/rxlink.types";

export interface RxLinkRequestTableProps {
  /** Rows in the order the admin queue wants them (open first, oldest first). */
  requests: RxLinkRequest[];
  onRowPress: (id: string) => void;
  /** Id of the request open in the side panel; its row is highlighted. */
  selectedId?: string | null;
  /** True while the store is fetching. */
  loading?: boolean;
  emptyMessage: string;
}
