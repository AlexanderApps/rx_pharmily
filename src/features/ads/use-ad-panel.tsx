import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { Linking, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { MediaView } from "@/features/media/media-view";
import { PersonLink } from "@/features/people/person-link";
import { professionName } from "@/features/profile/words";
import { isGone, toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { PanelView } from "@/shared/layout/browse-and-panel";
import { OnPhone } from "@/shared/layout/on-size";
import type { PageAction } from "@/shared/layout/page-info";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { Icon } from "@/shared/ui/icon";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { shareText } from "@/shared/utils/share-text";
import { timeAgoLabel } from "@/shared/utils/time-ago";
import { adKeys, deleteAd, setLifecycle, useAd, type Ad } from "./api";
import { Comments } from "./comments";
import { NextSteps, type Step } from "./next-steps";
import { PayBox } from "./pay-box";
import { AD_CATEGORIES, moneyText } from "./plans";
import { Reactions } from "./reactions";
import { useReportSheet } from "./report-sheet";
import type { ShownAdStatus } from "./types/ads.types";

type Part = Pick<PanelView, "actions" | "body">;

/** The open ad: to read and react to, or to look after when it is one's own. */
export function useAdPanel(id: string | undefined): PanelView | null {
  const me = useMe();
  const ad = useAd(id ?? "");
  const theirs = useOthersAd(ad.data);
  const own = useOwnAd(ad.data);
  if (!id) return null;
  if (!ad.data || isGone(ad.error)) {
    const problem = ad.error && toAppError(ad.error);
    return {
      code: "",
      title: "Ad",
      actions: [],
      body: !problem ? (
        <RecordSkeleton />
      ) : problem.kind === "not-found" ? (
        <StateView icon="file-search-outline" title="This ad isn't shown any more" text="It ended, or it was taken down." />
      ) : (
        <ErrorView error={problem} onRetry={() => void ad.refetch()} />
      ),
    };
  }
  const { data } = ad;
  const part = data.advertiserId === me.id ? own : theirs;
  return (
    part && {
      code: AD_CATEGORIES[data.category],
      title: data.title,
      when: timeAgoLabel(data.createdAt),
      isTitleInBody: true,
      ...part,
    }
  );
}

const share = (ad: Ad): PageAction => ({
  label: "Share",
  icon: "share-outline",
  kind: "icon",
  onPress: () => shareText(ad.title, [`An ad by ${ad.advertiser}`, ...(ad.website ? [ad.website] : [])]),
});

const TitleOnPhone = ({ ad }: { ad: Ad }) => (
  <OnPhone>
    <Text kind="title" role="heading" aria-level={2}>
      {ad.title}
    </Text>
  </OnPhone>
);

/** What it says, and the number that allows a medicine or device to be advertised. */
const AdText = ({ ad }: { ad: Ad }) => (
  <>
    <Text tone="quiet" selectable>
      {ad.text}
    </Text>
    {ad.fdaNumber ? (
      <View className="flex-row items-center gap-2">
        <Icon name="shield-check-outline" size={18} tone="green" />
        <Text kind="help" tone="quiet" selectable className="shrink">
          FDA number {ad.fdaNumber}
        </Text>
      </View>
    ) : null}
  </>
);

function useOthersAd(ad: Ad | undefined): Part | null {
  const report = useReportSheet(ad?.id);
  if (!ad) return null;
  const { website } = ad;
  return {
    actions: [
      share(ad),
      { label: "Report", icon: "flag-outline", kind: "menu", onPress: report.ask },
      ...(website
        ? [
            {
              label: "Visit website",
              icon: "open-in-new",
              hasIcon: true,
              kind: "main",
              onPress: () =>
                Linking.openURL(website).catch(() => {
                  toast.error("The website could not be opened");
                }),
            } satisfies PageAction,
          ]
        : []),
    ],
    body: (
      <>
        {ad.status === "ended" ? <Banner tone="grey" icon="clock-check-outline" title="This ad has ended." /> : null}
        <MediaView key={ad.id} media={ad.media} title={ad.title} />
        <TitleOnPhone ad={ad} />
        <PersonLink id={ad.advertiserId} name={ad.advertiser} className="flex-row items-center gap-2.5">
          <Avatar name={ad.advertiser} color={ad.advertiserColor} imageUrl={ad.advertiserImage} />
          <View className="min-w-0 flex-1">
            <Text kind="strong">{ad.advertiser}</Text>
            <Text kind="help" tone="faint">
              {ad.profession ? `Advertiser, ${professionName(ad.profession).toLowerCase()}` : "Advertiser"}
            </Text>
          </View>
        </PersonLink>
        <AdText ad={ad} />
        <Reactions ad={ad} isLocked={ad.status !== "approved"} />
        <Comments ad={ad} />
        {report.sheet}
      </>
    ),
  };
}

const NOTES: Partial<Record<ShownAdStatus, { title: string; text?: string }>> = {
  rejected: { title: "An admin didn't approve it", text: "Correct it and send it again." },
  suspended: { title: "An admin took it down for now", text: "Contact support to ask why." },
  banned: { title: "An admin took it down", text: "Contact support to ask why." },
  unpayable: { title: "The payment was cancelled", text: "Delete this ad and create a new one, or contact support." },
};

const stepsOf = ({ status, createdAt, plan }: Ad): Step[] => [
  { label: "Sent", note: formatShortDate(createdAt), state: "done" },
  status === "unpaid"
    ? { label: "Payment", note: "We mark it paid once the money arrives", state: "now" }
    : { label: "Paid", note: moneyText(plan.price), state: "done" },
  { label: "Review", note: "An admin reads it, and you get a notification", state: status === "unpaid" ? "later" : "now" },
  { label: `Live for ${plan.days} days`, note: "The days start when it goes live", state: "later" },
];

const LAST_DAY = { approved: "Shows until", inactive: "Paid until", ended: "Ended" } as const;

function factsOf({ plan, endsAt, status, likes, dislikes }: Ad): Detail[] {
  return [
    { icon: "calendar-range", label: "Time bought", value: `${plan.days} days, ${moneyText(plan.price)}` },
    // One that was closed or taken down has a last day too, but it no longer counts.
    ...(endsAt && status in LAST_DAY
      ? [{ icon: "clock-outline" as const, label: LAST_DAY[status as keyof typeof LAST_DAY], value: formatShortDate(endsAt) }]
      : []),
    ...(endsAt
      ? [
          { icon: "thumb-up-outline" as const, label: "Useful", value: String(likes) },
          { icon: "thumb-down-outline" as const, label: "Not useful", value: String(dislikes) },
        ]
      : []),
  ];
}

/** For whoever posted it: what it waits for, how it is doing, and what can be done with it. */
function useOwnAd(ad: Ad | undefined): Part | null {
  const client = useQueryClient();
  if (!ad) return null;
  const { status, payment } = ad;
  const isPaid = payment?.status === "paid";
  const refresh = () => client.invalidateQueries({ queryKey: adKeys.all });

  const go = async (save: () => Promise<void>, done: string): Promise<boolean> => {
    try {
      await save();
    } catch (error) {
      toast.error(toAppError(error).message, { label: "Try again", onPress: () => void go(save, done) });
      return false;
    }
    toast.success(done);
    await refresh();
    return true;
  };

  const edit: PageAction = {
    label: "Edit",
    icon: "pencil-outline",
    kind: "icon",
    onPress: () => router.push(`/ads/new?id=${ad.id}` as Href),
  };
  const pause: PageAction = {
    label: "Pause",
    icon: "pause-circle-outline",
    kind: "menu",
    onPress: async () => {
      const isSure = await confirm({
        title: "Pause this ad?",
        message: "Nobody sees it until you show it again. The days you paid for keep running.",
        confirmLabel: "Pause it",
      });
      if (isSure) await go(() => setLifecycle(ad.id, "inactive"), "Ad paused");
    },
  };
  const close: PageAction = {
    label: "Close for good",
    icon: "lock-outline",
    kind: "menu",
    isDanger: true,
    onPress: async () => {
      const isSure = await confirm({
        title: "Close this ad for good?",
        message: "Nobody sees it any more, and it can't be opened again. The money isn't returned.",
        confirmLabel: "Close it",
        cancelLabel: "Keep it",
        destructive: true,
      });
      if (isSure) await go(() => setLifecycle(ad.id, "closed"), "Ad closed");
    },
  };
  const remove: PageAction = {
    label: "Delete ad",
    icon: "trash-can-outline",
    kind: "menu",
    isDanger: true,
    onPress: async () => {
      const isSure = await confirm({
        title: "Delete this ad?",
        message: isPaid && (status === "pending" || status === "rejected") ? "It can't be brought back, and the money isn't returned." : "It can't be brought back.",
        confirmLabel: "Delete",
        cancelLabel: "Keep it",
        destructive: true,
      });
      if (isSure && (await go(() => deleteAd(ad.id), "Ad deleted"))) router.replace("/ads?view=mine" as Href);
    },
  };
  const steps: Record<ShownAdStatus, PageAction[]> = {
    unpaid: [edit, remove],
    unpayable: [remove],
    pending: [edit, remove],
    rejected: [{ ...edit, label: "Correct it", kind: "main" }, remove],
    approved: [share(ad), pause, close],
    inactive: [
      {
        label: "Show it again",
        icon: "play-circle-outline",
        kind: "main",
        busyLabel: "Saving",
        onPress: () => go(() => setLifecycle(ad.id, "approved"), "Ad is live again"),
      },
      close,
    ],
    ended: [remove],
    closed: [remove],
    suspended: [],
    banned: [],
  };
  const note = NOTES[status];
  const isWaiting = status === "unpaid" || status === "pending";
  const wasLive = !!ad.endsAt && status !== "rejected";

  return {
    actions: steps[status],
    body: (
      <>
        <View className="flex-row">
          <StatusTag of="ad" value={status} />
        </View>
        {note ? (
          <Banner
            tone="red"
            icon="alert-circle-outline"
            title={note.title}
            text={[ad.reason, note.text, status === "rejected" && isPaid ? "You don't pay twice." : null].filter(Boolean).join("\n")}
            isTall
          />
        ) : null}
        {status === "unpaid" && payment ? <PayBox payment={payment} /> : null}
        {isWaiting ? (
          <View className="gap-2.5">
            <Text kind="strong" role="heading" aria-level={3}>
              What happens next
            </Text>
            <NextSteps steps={stepsOf(ad)} />
          </View>
        ) : (
          <DetailRows details={factsOf(ad)} />
        )}
        <MediaView key={ad.id} media={ad.media} title={ad.title} />
        <TitleOnPhone ad={ad} />
        <AdText ad={ad} />
        {ad.website ? (
          <Text kind="help" tone="faint" selectable>
            {ad.website}
          </Text>
        ) : null}
        {wasLive ? <Comments ad={ad} /> : null}
      </>
    ),
  };
}
