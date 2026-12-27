import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { ListAndRecord } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { SEARCH_VIEWS, SearchList, type SearchView } from "./search-list";
import { useSearchRecord } from "./use-search-record";

/** /mediscope is the list and /mediscope/record the same list with a search open, as for RxRFQs. */
export function MediscopeScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const layout = useLayout();
  const { id, view } = useLocalSearchParams<{ id?: string; view?: string }>();
  const isPhone = layout === "phone";
  const query = view ? `?view=${view}` : "";
  if (!isPhone && !isOnRecord) return <Redirect href={`/mediscope/record${query}` as Href} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={`/mediscope${query}` as Href} />;
  return (
    <FeatureGate feature="MediScope" title="MediScope">
      <Searches id={id} view={SEARCH_VIEWS.find((one) => one.value === view)?.value ?? "market"} isOnRecord={isOnRecord} />
    </FeatureGate>
  );
}

function Searches({ id, view, isOnRecord }: { id?: string; view: SearchView; isOnRecord: boolean }) {
  const me = useMe();
  const { record, state, isMarkable } = useSearchRecord(id);
  const add = () => router.push("/mediscope/new" as Href);
  const actions: PageAction[] = can(me, "mediscope.create")
    ? [
        {
          label: "New search",
          icon: "plus",
          hasIcon: true,
          kind: isMarkable ? "outline" : "main",
          onPhone: "floating",
          onPress: add,
        },
      ]
    : [];

  return (
    <ListAndRecord
      page={{ title: "MediScope", actions }}
      listLabel="Searches"
      list={
        <SearchList
          view={view}
          onView={(next) => router.setParams({ view: next === "market" ? undefined : next })}
          openId={id}
          onNew={actions.length ? add : undefined}
        />
      }
      record={record}
      recordState={state}
      isOnRecord={isOnRecord}
      nothingPicked={{ icon: "heart-search", title: "Pick a search", text: "It opens here, beside the list." }}
    />
  );
}
