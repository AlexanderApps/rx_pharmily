import { useListViewPreference, type ListView } from "@/shared/hooks/use-list-view-preference";

export type RxRfqView = ListView;

const STORAGE_KEY = "rxpharmily:rfq-view";

/** Table/Cards choice for the web My RxRFQs screen. Defaults to "table". */
export function useRxRfqViewPreference(): [RxRfqView, (view: RxRfqView) => void] {
  return useListViewPreference(STORAGE_KEY);
}
