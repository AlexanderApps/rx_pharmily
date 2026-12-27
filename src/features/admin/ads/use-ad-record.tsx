import type { ReactNode } from "react";
import { Linking, View } from "react-native";
import { useAd } from "@/features/ads/api";
import { AD_CATEGORIES, moneyText, planText } from "@/features/ads/plans";
import { MediaView } from "@/features/media/media-view";
import { PersonLink } from "@/features/people/person-link";
import { isGone, toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import type { RecordView } from "@/shared/layout/list-and-record";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { DetailRows, type Detail } from "@/shared/ui/detail-rows";
import { Icon } from "@/shared/ui/icon";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate, whenInText } from "@/shared/utils/format-date";
import { PressedName } from "../pressed-name";
import { useDecision } from "../use-decision";
import { decideAd, useOpenReports, type AdReport } from "./api";
import { choicesFor, effectOf } from "./choices";

const openWebsite = (address: string) =>
  Linking.openURL(address).catch(() => {
    toast.error("The website could not be opened");
  });

/** One ad the way others see it, with who pays for it, what was reported, and the decision. */
export function useAdRecord(id: string | undefined, onDecided: () => void): { record: RecordView | null; state?: ReactNode } {
  const layout = useLayout();
  const isPhone = layout === "phone";
  const isWide = layout === "pc" || layout === "large";
  const { data: ad, error, refetch } = useAd(id ?? "");
  const { data: reports, error: reportsError, refetch: refetchReports } = useOpenReports(id);
  const { decision, asks } = useDecision({
    id: id ?? "",
    noteLabel: "Note to the advertiser",
    answers:
      ad && reports ? choicesFor(ad, reports.length).map(({ action, ...choice }) => ({ ...choice, save: (note) => decideAd(ad.id, action, note) })) : [],
    onDecided,
  });
  if (!id) return { record: null };
  if (!ad || isGone(error)) {
    const problem = error && toAppError(error);
    return {
      record: null,
      state: !problem ? (
        <RecordSkeleton />
      ) : problem.kind === "not-found" ? (
        <StateView icon="file-search-outline" title="This ad isn’t here any more" text="Its advertiser deleted it." />
      ) : (
        <ErrorView error={problem} onRetry={() => void refetch()} />
      ),
    };
  }
  // Without the reports there would be nothing to decide on.
  if (!reports) {
    return {
      record: null,
      state: reportsError ? <ErrorView error={toAppError(reportsError)} onRetry={() => void refetchReports()} /> : <RecordSkeleton />,
    };
  }

  const { title, category, status, createdAt, plan, payment, advertiser, advertiserId, fdaNumber, endsAt, reason, website } = ad;
  const sent = `Sent ${whenInText(createdAt)}`;
  const effect = effectOf(status, plan.days);
  const facts: Detail[] = [
    { label: "Advertiser", value: <PressedName id={advertiserId} name={advertiser} /> },
    { label: "Plan", value: planText(plan.days) },
    { label: "To pay", value: moneyText(plan.price) },
    ...(payment
      ? [
          {
            label: "Payment",
            value: (
              <View className="items-end">
                <StatusTag of="payment" value={payment.status} />
              </View>
            ),
          },
          { label: "Reference", value: payment.reference },
        ]
      : []),
    ...(category === "medication" || category === "medical-device" ? [{ label: "FDA number", value: fdaNumber }] : []),
    ...(endsAt ? [{ label: status === "ended" ? "Ended" : "Paid until", value: formatShortDate(endsAt) }] : []),
  ];
  const about = (
    <>
      <DetailRows details={facts} />
      {reason ? <Banner tone="grey" icon="message-text-outline" title="What the advertiser read." text={reason} /> : null}
      {effect ? (
        <Text kind="help" tone="faint">
          {effect}
        </Text>
      ) : null}
    </>
  );
  const text = (
    <>
      <Text tone="quiet" selectable>
        {ad.text}
      </Text>
      {fdaNumber ? (
        <View className="flex-row items-center gap-2">
          <Icon name="shield-check-outline" size={18} tone="green" />
          <Text kind="help" tone="quiet" selectable className="shrink">
            FDA number {fdaNumber}
          </Text>
        </View>
      ) : null}
      {website ? (
        <View className="-ml-4 flex-row web:md:-ml-3.5">
          <Button kind="link" icon="open-in-new" label={website.replace(/^https?:\/\/(www\.)?/, "")} onPress={() => openWebsite(website)} />
        </View>
      ) : null}
    </>
  );
  return {
    record: {
      id,
      code: isPhone ? AD_CATEGORIES[category] : `${AD_CATEGORIES[category]} · ${sent}`,
      title,
      when: sent,
      status: <StatusTag of="ad" value={status} />,
      lead: reports.length ? <Reports reports={reports} /> : undefined,
      // Where they stand under each other, the ad itself comes first.
      aside: isWide ? about : undefined,
      body: isPhone ? (
        <>
          <MediaView key={id} media={ad.media} title={title} />
          {text}
          {about}
        </>
      ) : (
        <>
          <View className="max-w-[620px] gap-3">
            <Card className="gap-3 p-4">
              <MediaView key={id} media={ad.media} title={title} />
              <Text kind="strong">{title}</Text>
              {text}
            </Card>
            <Text kind="help" tone="faint">
              This is how others see it.
            </Text>
          </View>
          {isWide ? null : about}
        </>
      ),
      decision,
      followKey: asks,
    },
  };
}

function Reports({ reports }: { reports: AdReport[] }) {
  const people = new Set(reports.map(({ reporterId }) => reporterId)).size;
  return (
    <View className="max-w-[620px] gap-2.5 rounded-xl bg-redTint px-3.5 py-3">
      <View className="flex-row items-center gap-2.5">
        <Icon name="flag-outline" tone="red" />
        <Text tone="red" className="font-semibold">
          Reported by {people === 1 ? "1 person" : `${people} people`}
        </Text>
      </View>
      {reports.map(({ id, reason, reporterId, reporter, createdAt }) => (
        <View key={id} className="gap-0.5 pl-[30px]">
          <Text selectable>{reason}</Text>
          <View className="flex-row">
            <PersonLink id={reporterId} name={reporter}>
              <Text kind="help" tone="quiet">
                {reporter}, {whenInText(createdAt)}
              </Text>
            </PersonLink>
          </View>
        </View>
      ))}
    </View>
  );
}
