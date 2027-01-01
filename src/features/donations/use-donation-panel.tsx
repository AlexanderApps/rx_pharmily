import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { audienceText } from "@/features/audience/audience";
import { can, useMe, type Me } from "@/features/auth/me";
import { isMine, useMine } from "@/features/auth/mine";
import { linkDonation } from "@/features/chat/linked";
import { sendInChat } from "@/features/chat/send-in-chat";
import { useBookmark } from "@/features/bookmarks/use-bookmark";
import { isGone, toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { PanelView } from "@/shared/layout/browse-and-panel";
import type { PageAction } from "@/shared/layout/page-info";
import { Banner } from "@/shared/ui/banner";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { printOrExportPdf } from "@/shared/utils/pdf";
import { shareText } from "@/shared/utils/share-text";
import { timeAgoInText } from "@/shared/utils/time-ago";
import {
  deleteDonation,
  donationKeys,
  donationTitle,
  isAvailable,
  setStatus,
  titleOf,
  useClaim,
  useClaims,
  useDonation,
  type Claim,
  type Donation,
} from "./api";
import { ClaimFields } from "./claim/claim-fields";
import { useClaimForm } from "./claim/use-claim-form";
import { AskedFor, ClaimsReceived } from "./claims-received";
import { recordHref } from "./donation-lists";
import { ItemFacts } from "./item-facts";
import type { DonationStatus } from "./types/donation.types";
import { donationHtml } from "./utils/donation-pdf";

const LOADING: PanelView = { code: "", title: "Donation", actions: [], body: <RecordSkeleton /> };

const failed = (error: unknown, what: string, onRetry: () => void): PanelView => {
  const problem = toAppError(error);
  return {
    code: "",
    title: "Donation",
    actions: [],
    body:
      problem.kind === "not-found" ? (
        <StateView icon="file-search-outline" title={`This ${what} isn't open to you`} text="It was closed or deleted, or it was never shared with your facility." />
      ) : (
        <ErrorView error={problem} onRetry={onRetry} />
      ),
  };
};

/** The open donation: to claim from it, or to look after it when it is one's own. */
export function useDonationPanel(id: string | undefined, itemId: string | undefined): PanelView | null {
  const donation = useDonation(id ?? "");
  const claims = useClaims(id ?? "");
  const mine = useMine();
  const theirs = useOtherDonation(donation.data, claims.data, itemId);
  const own = useOwnDonation(donation.data, claims.data);

  if (!id) return null;
  if (!donation.data || isGone(donation.error)) return donation.error ? failed(donation.error, "donation", () => void donation.refetch()) : LOADING;
  const { data } = donation;
  const panel = isMine(mine, data.createdBy, data.facilityId) ? own : theirs;
  if (!panel) return LOADING;
  return {
    ...panel,
    code: data.code,
    when: `Posted ${timeAgoInText(data.createdAt)}`,
    body: (
      <>
        {data.isRemoved ? (
          <Banner
            tone="red"
            icon="alert-circle-outline"
            title="An admin took this down"
            text={data.removedReason ?? "Contact support to ask why."}
            isTall
          />
        ) : null}
        {claims.error && !claims.data ? (
          <Banner
            tone="red"
            icon="alert-circle-outline"
            title="The claims didn't load."
            action={{ label: "Try again", onPress: () => void claims.refetch() }}
          />
        ) : null}
        {panel.body}
      </>
    ),
  };
}

type Part = Pick<PanelView, "title" | "actions" | "body">;

/** Print and share are the same for everyone. */
function commonActions(donation: Donation, me: Me): PageAction[] {
  const left = donation.items.filter((item) => isAvailable(item));
  return [
    {
      label: "Share",
      icon: "share-outline",
      kind: "menu",
      onPress: () =>
        shareText(`${donation.code}, ${titleOf(left.map((item) => item.product), "donation")}`, [
          `${donation.facilityName} is giving it away`,
        ]),
    },
    ...(can(me, "print.export")
      ? [
          {
            label: "Print",
            icon: "printer-outline",
            kind: "menu",
            onPress: () => printOrExportPdf(donationHtml(donation), donation.code),
          } satisfies PageAction,
        ]
      : []),
    ...(donation.status === "opened" ? sendInChat(me, linkDonation(donation)) : []),
  ];
}

/** Some people give the same words twice. Once is enough. */
const About = ({ donation }: { donation: Donation }) =>
  donation.note || donation.terms ? (
    <View className="gap-1">
      {[...new Set([donation.note, donation.terms])].filter(Boolean).map((text) => (
        <Text key={text} tone="quiet" selectable>
          {text}
        </Text>
      ))}
    </View>
  ) : null;

function Items({ title, donation }: { title: string; donation: Donation }) {
  // One that is past its date is still there for whoever gives it, to take it back.
  const items = donation.items.filter((item) => item.isActive && item.quantity > 0);
  return (
    <View className="gap-1">
      <Text kind="strong" role="heading" aria-level={3}>
        {title}
      </Text>
      {items.length ? (
        <View className="rounded-2xl border border-line bg-card px-3.5 web:md:rounded-none web:md:border-0 web:md:bg-transparent web:md:px-0">
          {items.map((item, index) => (
            <View key={item.id} className={`gap-1 py-2.5 ${index ? "border-t border-line" : ""}`}>
              <Text className="font-semibold">{item.product}</Text>
              <ItemFacts item={item} />
            </View>
          ))}
        </View>
      ) : (
        <Text tone="faint">Nothing left.</Text>
      )}
    </View>
  );
}

/** Why this person can't ask for any, or undefined when they can. */
function whyNotClaim(me: Me, donation: Donation): string | undefined {
  if (donation.isRemoved) return "This donation was taken down";
  if (donation.status !== "opened") return "This donation is closed";
  if (!donation.items.some((item) => isAvailable(item))) return "Everything has been given away";
  if (!can(me, "donations.claim")) return "Only verified professionals can claim";
  if (!me.facilities.length) return "Join a facility first, to claim for it";
  return undefined;
}

const CLAIM_LOOK = {
  pending: { tone: "amber", icon: "clock-outline", title: "You asked for this. They haven't answered yet." },
  approved: { tone: "green", icon: "check-circle-outline", title: "Your claim was approved" },
  rejected: { tone: "red", icon: "close-circle-outline", title: "Your claim was declined" },
} as const;

/** For everyone else: what it is, and a claim for some of it. */
function useOtherDonation(donation: Donation | undefined, claims: Claim[] | undefined, itemId: string | undefined): Part | null {
  const me = useMe();
  const mine = useMine();
  // An admin is given everyone's claims. Only their own facility's count here.
  const sent = claims?.filter((claim) => isMine(mine, claim.createdBy, claim.facilityId)) ?? [];
  // One that arrived without its items is finished with the same form.
  const unfinished = sent.find((claim) => claim.status === "pending" && !claim.items.length);
  const claim = useClaimForm(donation, itemId, unfinished);
  const bookmark = useBookmark("donation", donation?.id ?? "", {
    code: donation?.code,
    title: donation ? donationTitle(donation) : "",
    subtitle: donation?.facilityName,
    status: donation?.status,
  });
  if (!donation) return null;

  const last = sent.find((one) => one !== unfinished);
  const isWaiting = last?.status === "pending";
  const lockedReason = whyNotClaim(me, donation);
  const isClaiming = !lockedReason && !isWaiting && !!claims;
  const opened = donation.items.find((item) => item.id === itemId);
  return {
    title: opened && isAvailable(opened) ? opened.product : donationTitle(donation),
    actions: [
      ...commonActions(donation, me),
      {
        label: bookmark.isOn ? "Remove bookmark" : "Bookmark",
        icon: bookmark.isOn ? "bookmark" : "bookmark-outline",
        kind: "icon",
        isOn: bookmark.isOn,
        onPress: bookmark.toggle,
      },
      ...(isWaiting || !claims
        ? []
        : [
            {
              label: "Send claim",
              icon: "send-outline",
              kind: "main",
              busyLabel: "Sending",
              lockedReason,
              onPress: claim.send,
            } satisfies PageAction,
          ]),
    ],
    body: (
      <>
        <DetailRows
          details={[
            { icon: "domain", label: "From", value: donation.facilityName },
            { icon: "map-marker-outline", label: "Where", value: donation.facilityLocation },
          ]}
        />
        <About donation={donation} />
        {last ? (
          <View className="gap-2">
            <Banner {...CLAIM_LOOK[last.status]} />
            <AskedFor items={last.items} />
          </View>
        ) : null}
        {unfinished ? (
          <Banner
            tone="amber"
            icon="alert-circle-outline"
            title="Your claim has no items yet"
            text="Sending it stopped halfway. Tick what you need and send it again."
            isTall
          />
        ) : null}
        {isClaiming ? <ClaimFields claim={claim} /> : <Items title="What is left" donation={donation} />}
      </>
    ),
  };
}

const DONE: Record<DonationStatus, string> = {
  opened: "Others can see it again",
  hidden: "Hidden from others",
  closed: "Donation closed",
};

/** For whoever gives it, and their colleagues: the claims first, then what is left. */
function useOwnDonation(donation: Donation | undefined, claims: Claim[] | undefined): Part | null {
  const me = useMe();
  const client = useQueryClient();
  if (!donation) return null;

  const go = async (save: () => Promise<void>, done: string): Promise<boolean> => {
    try {
      await save();
      toast.success(done);
      await client.invalidateQueries({ queryKey: donationKeys.all });
      return true;
    } catch (error) {
      toast.error(toAppError(error).message, { label: "Try again", onPress: () => void go(save, done) });
      return false;
    }
  };
  const step = (status: DonationStatus) => go(() => setStatus(donation.id, status), DONE[status]);
  const waiting = claims?.filter((claim) => claim.status === "pending").length ?? 0;
  const some = `${waiting} ${waiting === 1 ? "claim" : "claims"}`;

  const show: PageAction = { label: "Show it again", icon: "eye-outline", kind: "menu", onPress: () => step("opened") };
  const hide: PageAction = { label: "Hide for now", icon: "eye-off-outline", kind: "menu", onPress: () => step("hidden") };
  const close: PageAction = {
    label: "Close donation",
    icon: "lock-outline",
    kind: "menu",
    onPress: async () => {
      const isSure = await confirm({
        title: "Close this donation?",
        message: waiting
          ? `Nobody can ask for any more. You can still answer the ${some} waiting.`
          : "Nobody can ask for any more. You can open it again.",
        confirmLabel: "Close it",
      });
      if (isSure) await step("closed");
    },
  };
  const steps: Record<DonationStatus, PageAction[]> = {
    opened: [hide, close],
    hidden: [show, close],
    closed: [{ ...show, label: "Open again", icon: "lock-open-outline" }],
  };
  const facts: Detail[] = [
    { icon: "tag-outline", label: "Category", value: donation.categories.join(", ") },
    { icon: "eye-outline", label: "Shown to", value: audienceText(donation.scope, donation.rules, "Every facility") },
    { icon: "domain", label: "From", value: donation.facilityName },
  ];

  return {
    title: donationTitle(donation),
    actions: [
      ...commonActions(donation, me),
      ...(donation.isRemoved
        ? []
        : [
            {
              label: "Edit",
              icon: "pencil-outline",
              kind: "menu",
              onPress: () => router.push(`/donations/new?id=${donation.id}` as Href),
            } satisfies PageAction,
            ...steps[donation.status],
            // The database lets only the person who posted it delete it.
            ...(donation.createdBy === me.id
              ? [
                  {
                    label: "Delete donation",
                    icon: "trash-can-outline",
                    kind: "menu",
                    isDanger: true,
                    onPress: async () => {
                      const isSure = await confirm({
                        title: "Delete this donation?",
                        message: waiting
                          ? `It goes away for everyone, with the ${some} waiting. They aren't told.`
                          : "It goes away for everyone, and can't be brought back.",
                        confirmLabel: "Delete",
                        cancelLabel: "Keep it",
                        destructive: true,
                      });
                      if (isSure && (await go(() => deleteDonation(donation.id), "Donation deleted"))) {
                        router.replace("/donations?view=mine" as Href);
                      }
                    },
                  } satisfies PageAction,
                ]
              : []),
          ]),
    ],
    body: (
      <>
        <View className="flex-row">
          <StatusTag of="donation" value={donation.status} />
        </View>
        {claims ? <ClaimsReceived donation={donation} claims={claims} /> : null}
        <Items title="Left to give" donation={donation} />
        <About donation={donation} />
        <DetailRows details={facts} />
      </>
    ),
  };
}

/** One of someone's own claims. It still opens when the donation itself is no longer shown. */
export function useClaimPanel(id: string | undefined): PanelView | null {
  const claim = useClaim(id ?? "");
  if (!id) return null;
  if (!claim.data || isGone(claim.error)) return claim.error ? failed(claim.error, "claim", () => void claim.refetch()) : { ...LOADING, title: "Your claim" };
  const { data } = claim;
  const { donation } = data;
  const isUnfinished = data.status === "pending" && !data.items.length;
  return {
    code: donation?.code ?? "Donation closed",
    title: titleOf(data.items.map((item) => item.product), "Your claim"),
    when: `Asked ${timeAgoInText(data.createdAt)}`,
    actions: donation
      ? [
          {
            label: isUnfinished ? "Finish it" : "See the donation",
            icon: "hand-heart-outline",
            kind: isUnfinished ? "main" : "outline",
            onPhone: "bar",
            onPress: () => router.push(recordHref({ id: data.donationId })),
          },
        ]
      : [],
    body: (
      <>
        <View className="flex-row">
          <StatusTag of="request" value={data.status} />
        </View>
        <DetailRows
          details={[
            ...(donation
              ? ([
                  { icon: "domain", label: "From", value: donation.facilityName },
                  { icon: "map-marker-outline", label: "Where", value: donation.facilityLocation },
                ] satisfies Detail[])
              : []),
            { icon: "account-outline", label: "For", value: data.facilityName },
            { icon: "send-outline", label: "Asked", value: formatShortDate(data.createdAt) },
          ]}
        />
        <Section title="What you asked for">
          {isUnfinished ? <Text tone="amber">Sending it stopped halfway, so it has no items yet.</Text> : <AskedFor items={data.items} />}
        </Section>
        {donation ? null : <Text tone="faint">They closed this donation, so its details no longer show here.</Text>}
        {data.note ? <Section title="Your note">
            <Text tone="quiet">{data.note}</Text>
          </Section> : null}
        {data.status === "approved" && donation?.terms ? (
          <Section title="How to get it">
            <Text tone="quiet">{donation.terms}</Text>
          </Section>
        ) : null}
      </>
    ),
  };
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View className="gap-1.5">
    <Text kind="strong" role="heading" aria-level={3}>
      {title}
    </Text>
    {children}
  </View>
);
