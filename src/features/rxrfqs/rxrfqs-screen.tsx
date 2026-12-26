import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { REQUEST_VIEWS, RequestList, type RequestView } from "./request-list";
import { useRequest } from "./use-request";

/**
 * /rfqs is the list and /rfqs/record the same list with a request open. A PC shows both at
 * once, so it always stays on the second: the list then keeps its place while requests are
 * opened one after the other.
 */
export function RxRfqsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const layout = useLayout();
  const { id, view } = useLocalSearchParams<{ id?: string; view?: string }>();
  const isPhone = layout === "phone";
  const query = view ? `?view=${view}` : "";
  if (!isPhone && !isOnRecord) return <Redirect href={`/rfqs/record${query}` as Href} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={`/rfqs${query}` as Href} />;
  return (
    <FeatureGate feature="RxRFQ" title="RxRFQs">
      <Requests id={id} view={REQUEST_VIEWS.find((one) => one.value === view)?.value ?? "market"} isOnRecord={isOnRecord} />
    </FeatureGate>
  );
}

function Requests({ id, view, isOnRecord }: { id?: string; view: RequestView; isOnRecord: boolean }) {
  const me = useMe();
  const { record, state } = useRequest(id);
  const add = () => router.push("/rfqs/new" as Href);
  const actions: PageAction[] = can(me, "rxrfq.create")
    ? [{ label: "New RxRFQ", icon: "plus", hasIcon: true, kind: "main", onPhone: "floating", onPress: add }]
    : [];

  return (
    <ListAndRecord
      page={{ title: "RxRFQs", actions }}
      listLabel="Requests"
      list={
        <RequestList
          view={view}
          onView={(next) => router.setParams({ view: next === "market" ? undefined : next })}
          openId={id}
          onNew={actions.length ? add : undefined}
        />
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={{ icon: "file-document-outline", title: "Pick a request", text: "It opens here, beside the list." }}
    />
  );
}
