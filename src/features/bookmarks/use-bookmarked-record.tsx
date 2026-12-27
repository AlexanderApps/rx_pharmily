import type { ReactNode } from "react";
import { View } from "react-native";
import { useDonationPanel } from "@/features/donations/use-donation-panel";
import { useSearchRecord } from "@/features/mediscope/use-search-record";
import { useJobRecord } from "@/features/rxjobs/use-job-record";
import { useRequest } from "@/features/rxrfqs/use-request";
import type { RecordView } from "@/shared/layout/list-and-record";
import type { BookmarkContentType } from "./types/bookmarks.types";

/** The open one, exactly as its own section shows it. The other three stay idle. */
export function useBookmarkedRecord(
  type: BookmarkContentType | undefined,
  id: string | undefined,
): { record: RecordView | null; state?: ReactNode } {
  const only = (wanted: BookmarkContentType) => (type === wanted ? id : undefined);
  const request = useRequest(only("rxrfq"));
  const search = useSearchRecord(only("mediscope"));
  const job = useJobRecord(only("job"));
  const donation = useDonationPanel(only("donation"), undefined);

  if (type === "rxrfq") return request;
  if (type === "mediscope") return search;
  if (type === "job") return job;
  if (!donation) return { record: null };
  const { code, title, when, actions, body } = donation;
  return {
    record: {
      id,
      code: code || undefined,
      title,
      when,
      actions,
      // Donations are made for a narrow panel.
      body: <View className="w-full max-w-[560px] gap-4">{body}</View>,
    },
  };
}
