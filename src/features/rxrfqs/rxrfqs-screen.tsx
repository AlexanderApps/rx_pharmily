import type { Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { usePagedList } from "@/shared/hooks/use-paged-list";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import { ListRow } from "@/shared/ui/list-row";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { formatShortDate } from "@/shared/utils/format-date";
import { timeLeft } from "@/shared/utils/time-left";
import { fetchOpenRxRfqs, rxRfqKeys } from "./api";

/** The open requests, to show the frame with real records. Stage 4 brings the rest of the section. */
export function RxRfqsScreen() {
  return (
    <FeatureGate feature="RxRFQ" title="RxRFQs">
      <OpenRequests />
    </FeatureGate>
  );
}

function OpenRequests() {
  const list = usePagedList(rxRfqKeys.open(), fetchOpenRxRfqs);
  return (
    <ListAndRecord
      page={{ title: "RxRFQs" }}
      listLabel="Open requests"
      list={
        <PagedListView
          list={list}
          keyOf={(row) => row.id}
          empty={{ icon: "file-document-outline", title: "No open requests", text: "New ones show here as facilities post them." }}
          renderItem={(row) => (
            <ListRow
              top={row.code}
              title={row.title}
              note={`${row.facilityName} · ${row.itemCount} ${row.itemCount === 1 ? "item" : "items"}`}
              end={formatShortDate(row.deadline)}
              isSoon={timeLeft(row.deadline).state === "soon"}
              href={`/rfqs/record?id=${row.id}` as Href}
            />
          )}
        />
      }
      record={null}
      isOnRecord={false}
      nothingPicked={{
        icon: "file-document-outline",
        title: "The request will open here",
        text: "Opening, quoting and awarding come in the next stage.",
      }}
    />
  );
}
