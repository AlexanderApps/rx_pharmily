import { Redirect, router, useLocalSearchParams, type Href } from "expo-router";
import { FeatureGate } from "@/features/auth/feature-gate";
import { can, useMe } from "@/features/auth/me";
import { BrowseAndPanel } from "@/shared/layout/browse-and-panel";
import type { PageInfo } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Available, MyClaims, MyDonations, recordHref } from "./donation-lists";
import { useClaimPanel, useDonationPanel } from "./use-donation-panel";

const VIEWS = [
  { value: "available", label: "Available" },
  { value: "mine", label: "My donations" },
  { value: "claims", label: "My claims" },
];

/**
 * /donations is what can be claimed, and /donations/record the same with one open. A PC shows
 * both at once, so it always stays on the second, as for RxRFQs.
 */
export function DonationsScreen({ isOnRecord = false }: { isOnRecord?: boolean }) {
  const layout = useLayout();
  const { id, claim, view } = useLocalSearchParams<{ id?: string; claim?: string; view?: string }>();
  const isPhone = layout === "phone";
  if (!isPhone && !isOnRecord) return <Redirect href={recordHref({ view })} />;
  if (isPhone && isOnRecord && !id && !claim) return <Redirect href={`/donations${view ? `?view=${view}` : ""}` as Href} />;
  return (
    <FeatureGate feature="Donations" title="Donations">
      <Donations isOnlyRecord={isPhone && isOnRecord} />
    </FeatureGate>
  );
}

function Donations({ isOnlyRecord }: { isOnlyRecord: boolean }) {
  const me = useMe();
  const { id, item, claim, view: asked } = useLocalSearchParams<{ id?: string; item?: string; claim?: string; view?: string }>();
  const view = VIEWS.some((one) => one.value === asked) ? asked : "available";
  const donation = useDonationPanel(claim ? undefined : id, item);
  const ownClaim = useClaimPanel(claim);
  const panel = ownClaim ?? donation;
  const give = () => router.push("/donations/new" as Href);
  const page: PageInfo = {
    title: "Donations",
    actions: can(me, "donations.create")
      ? [
          {
            label: "Give a donation",
            icon: "plus",
            hasIcon: true,
            // One blue button per page, and the claim's comes first.
            kind: panel?.actions.some((action) => action.kind === "main") ? "outline" : "main",
            onPhone: "header",
            onPress: give,
          },
        ]
      : [],
  };
  const close = () => router.setParams({ id: undefined, item: undefined, claim: undefined });

  if (isOnlyRecord) {
    return (
      <BrowseAndPanel page={{ ...page, back: { label: "Donations", href: "/donations" as Href } }} panel={panel} onClosePanel={close}>
        {null}
      </BrowseAndPanel>
    );
  }
  const list = {
    page,
    panel,
    onClosePanel: close,
    openId: claim ?? id,
    openItemId: item,
    onGive: page.actions?.length ? give : undefined,
    views: {
      options: VIEWS,
      value: view ?? "available",
      // Another list, so nothing of the last one stays open beside it.
      onChange: (next: string) =>
        router.setParams({ view: next === "available" ? undefined : next, id: undefined, item: undefined, claim: undefined }),
    },
  };
  if (view === "mine") return <MyDonations {...list} />;
  if (view === "claims") return <MyClaims {...list} />;
  return <Available {...list} />;
}
