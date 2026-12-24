import type { Job } from "@/features/rxjobs/types/rxjobs.types";

export interface JobListTableProps {
  jobs: Job[];
  /** Same handler the card list gets as `onCardPress`. */
  onRowPress: (id: string) => void;
  /** Id of the job open in the side panel; its row is highlighted. */
  selectedId?: string | null;
  /** True while the store is fetching. */
  loading?: boolean;
  /** Shown when `jobs` is empty. */
  emptyMessage: string;
}
