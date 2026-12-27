import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { BrowseAndPanel } from "@/shared/layout/browse-and-panel";
import type { PageInfo } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { LiveAds, MyAds } from "./ad-lists";
import { useAdPanel } from "./use-ad-panel";

const VIEWS = [
  { value: "browse", label: "Browse" },
  { value: "mine", label: "My ads" },
];

/** /ads is the ads, and /ads/record the same with one open, as for Donations. */
export function AdsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const layout = useLayout();
  const { id, view } = useLocalSearchParams<{ id?: string; view?: string }>();
  const isPhone = layout === "phone";
  const query = view ? `?view=${view}` : "";
  if (!isPhone && !isOnRecord) return <Redirect href={`/ads/record${query}` as Href} />;
  if (isPhone && isOnRecord && !id) return <Redirect href={`/ads${query}` as Href} />;
  return (
    <FeatureGate feature="Ads" title="RxAds">
      <Ads id={id} isMine={view === "mine"} isOnlyRecord={isPhone && isOnRecord} />
    </FeatureGate>
  );
}

function Ads({ id, isMine, isOnlyRecord }: { id?: string; isMine: boolean; isOnlyRecord: boolean }) {
  const me = useMe();
  const panel = useAdPanel(id);
  const create = () => router.push("/ads/new" as Href);
  const canCreate = can(me, "ads.create");
  const page: PageInfo = {
    title: "RxAds",
    actions: canCreate
      ? [
          {
            label: "Create an ad",
            icon: "plus",
            hasIcon: true,
            // One blue button per page, and the ad's own comes first.
            kind: panel?.actions.some((action) => action.kind === "main") ? "outline" : "main",
            onPhone: "header",
            onPress: create,
          },
        ]
      : [],
  };
  const close = () => router.setParams({ id: undefined });

  if (isOnlyRecord) {
    return (
      <BrowseAndPanel page={{ ...page, back: { label: "RxAds", href: "/ads" as Href } }} panel={panel} onClosePanel={close}>
        {null}
      </BrowseAndPanel>
    );
  }
  const list = {
    page,
    panel,
    onClosePanel: close,
    openId: id,
    onCreate: canCreate ? create : undefined,
    views: {
      options: VIEWS,
      value: isMine ? "mine" : "browse",
      // Another list, so nothing of the last one stays open beside it.
      onChange: (next: string) => router.setParams({ view: next === "mine" ? next : undefined, id: undefined }),
    },
  };
  return isMine ? <MyAds {...list} /> : <LiveAds {...list} />;
}
