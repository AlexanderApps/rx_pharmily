import type { MediscopeCardData } from "@/features/mediscope/types/mediscope.types";

export interface MediscopeListTableProps {
  requests: MediscopeCardData[];
  /** Same handler the card list gets as `onCardPress`. */
  onRowPress: (id: string) => void;
  /** Id of the request open in the side panel; its row is highlighted. */
  selectedId?: string | null;
  /** Mirrors MediscopeListContainer's `isCreatorView` (shows the Responses column). */
  isCreatorView?: boolean;
  /** True while the store is fetching. */
  loading?: boolean;
  /** Shown when `requests` is empty. */
  emptyMessage: string;
}
