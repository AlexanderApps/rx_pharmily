import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { useAppSettings } from "@/features/auth/app-settings";
import { useMe } from "@/features/auth/me";
import { openChat, openTeamChat } from "@/features/chat/api";
import { chatHref } from "@/features/chat/chat-href";
import { pickPicture } from "@/features/media/pick-picture";
import { RateForm } from "@/features/ratings/rate-form";
import { sendForChecking, useDocuments } from "@/features/verification/api";
import { Documents } from "@/features/verification/documents";
import { Standing } from "@/features/verification/standing";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { RecordView } from "@/shared/layout/list-and-record";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { Stars } from "@/shared/ui/stars";
import { ErrorView } from "@/shared/ui/state-view";
import { StatusTag } from "@/shared/ui/status-tag";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { whereIAm } from "@/shared/utils/where-i-am";
import { useChangePlace } from "./change-place";
import { Delivery } from "./delivery";
import { useMyPlaces, type MyPlace, type MyRequest } from "./my-places";
import { OrganizationFacilities } from "./organization-facilities";
import { OwnershipSheet } from "./ownership-sheet";
import { askToJoin, endMembership, leaveOrganization, takeBackRequest, useJoinRequests } from "./people";
import { ownerOf, placeKeys, placeWords, usePlace, type Place, type PlaceKind } from "./place";
import { PlaceOrganization, PlacePrices, PlaceVerification, PlaceVisibility } from "./place-aside";
import { PlaceDetails } from "./place-details";
import { PLACES } from "./place-href";
import { PlacePeople } from "./place-people";

interface PlaceRecord {
  record: RecordView | null;
  state?: ReactNode;
  hasMain: boolean;
}

/** One facility or organization, for whoever runs it, for its people and for everyone else. */
export function usePlaceRecord(kind: PlaceKind, id: string | undefined): PlaceRecord {
  const place = usePlace(kind, id);
  const mine = useMyPlaces();
  const mineOne = mine.data?.places.find((one) => one.id === id);
  const asked = mine.data?.requests.find((one) => one.placeId === id && !one.isRefused);
  const view = usePlaceView(kind, id ?? "", place.data, mineOne, asked);
  if (!id) return { record: null, hasMain: false };
  const error = place.error ?? mine.error;
  if (!place.data || !mine.data) {
    const retry = () => {
      void place.refetch();
      void mine.refetch();
    };
    return {
      record: null,
      state: error ? <ErrorView error={toAppError(error)} onRetry={retry} /> : <RecordSkeleton />,
      hasMain: false,
    };
  }
  return { record: view, hasMain: !!view?.actions?.some((action) => action.kind === "main") };
}

function usePlaceView(
  kind: PlaceKind,
  id: string,
  place: Place | undefined,
  mine: MyPlace | undefined,
  asked: MyRequest | undefined,
): RecordView | null {
  const me = useMe();
  const client = useQueryClient();
  const layout = useLayout();
  const isPhone = layout === "phone";
  // Without room beside it, the rest comes after what matters most.
  const isNarrow = isPhone || layout === "tablet";
  const { data: settings } = useAppSettings();
  const runsIt = !!mine?.runsIt;
  const { data: joins } = useJoinRequests(kind, id, runsIt);
  const { data: documents } = useDocuments({ type: kind, id }, runsIt);
  const { save } = useChangePlace({ kind, id });
  const [sheet, setSheet] = useState<"rate" | "own" | null>(null);
  if (!place) return null;

  const { name, verification } = place;
  const isFacility = kind === "facility";
  const isMember = !!mine;
  const isVerified = verification === "verified";
  const isOpen = verification === "unverified" || verification === "rejected";
  const hasRatings = !!settings?.hasRatings;

  /** Says what went wrong. True when it worked. */
  const attempt = async (action: () => Promise<unknown>, failed: string): Promise<boolean> => {
    try {
      await action();
      return true;
    } catch (error) {
      toast.error(`${failed} ${toAppError(error).message}`);
      return false;
    }
  };

  const sendPapers = async () => {
    if (!documents?.length) return toast.error("Add a photo of at least one document first.");
    const isSure = await confirm({
      title: `Send the papers of ${name}?`,
      message: "An admin checks them within 1 to 2 business days. You can't change them, or the details, until then.",
      confirmLabel: "Send",
    });
    if (!isSure) return;
    if (!(await attempt(() => sendForChecking(ownerOf(place)), "Not sent."))) return;
    await client.invalidateQueries({ queryKey: placeKeys.all });
    toast.success("Sent. You hear from us in 1 to 2 business days.");
  };

  const write = () =>
    attempt(async () => {
      const chatId = isMember
        ? await openTeamChat({ id, name, kind }, me.id)
        : await openChat(isFacility ? { facilityId: id } : { organizationId: id });
      router.push(chatHref(chatId));
    }, "The chat didn't open.");

  const join = async () => {
    if (await attempt(() => askToJoin(client, kind, id, me.id), "Not sent.")) {
      toast.success("Sent. You hear from us when there is an answer.");
    }
  };

  const changePicture = () =>
    attempt(async () => {
      const url = await pickPicture("logos");
      if (url) await save("picture", { logo_url: url });
    }, "The picture didn't change.");

  const saveSpot = async () => {
    const isSure = await confirm({
      title: `Are you at ${name} now?`,
      message: "This saves where you are as its place on the map. People see how far it is from them.",
      confirmLabel: "Save this place",
    });
    if (!isSure) return;
    await attempt(async () => {
      const here = await whereIAm();
      if (!here) return toast.error("The app may not see where you are. Allow it in your settings.");
      await save("place on the map", { ...here });
      toast.success("Its place on the map is saved");
    }, "Not saved.");
  };

  const leave = async () => {
    const isSure = await confirm({
      title: `Leave ${name}?`,
      message: "You can no longer act for it. To come back you ask to join again.",
      confirmLabel: "Leave",
      cancelLabel: "Stay",
      destructive: true,
    });
    if (!isSure || !mine) return;
    if (!(await attempt(() => endMembership(client, kind, mine.membershipId), "Not changed."))) return;
    toast.success(`You left ${name}`);
    router.replace(PLACES);
  };

  const { organization } = place;
  const leaveOrganizationToo = async () => {
    const isSure = await confirm({
      title: `Take ${name} out of ${organization?.name}?`,
      message: "To come back it asks to join again.",
      confirmLabel: "Take out",
      cancelLabel: "Keep it there",
      destructive: true,
    });
    if (isSure) await attempt(() => leaveOrganization(client, id, true), "Not changed.");
  };

  const canChat = me.features.includes("RxChat") && isVerified;
  const menu = (when: boolean, action: Omit<PageAction, "kind">): PageAction[] => (when ? [{ ...action, kind: "menu" }] : []);
  const actions: PageAction[] = [
    ...(runsIt && isOpen
      ? [{ label: "Send for checking", icon: "send", kind: "main", busyLabel: "Sending", onPress: sendPapers } satisfies PageAction]
      : []),
    ...(!isMember && !asked && isVerified
      ? [
          {
            label: "Ask to join",
            icon: "account-plus-outline",
            kind: "main",
            busyLabel: "Asking",
            onPress: join,
            lockedReason: me.verification === "verified" ? undefined : "Get verified first, then you can ask to join.",
          } satisfies PageAction,
        ]
      : []),
    ...menu(canChat, { label: isMember ? "Write to everyone here" : "Send a message", icon: "chat-outline", onPress: () => void write() }),
    ...menu(hasRatings && !isMember, { label: "Rate it", icon: "star-outline", onPress: () => setSheet("rate") }),
    ...menu(runsIt, { label: "Change its picture", icon: "camera-outline", onPress: () => void changePicture() }),
    ...menu(runsIt, { label: "Save its place on the map", icon: "map-marker-check-outline", onPress: () => void saveSpot() }),
    ...menu(isMember && !runsIt && me.verification === "verified", {
      label: "Ask to run it",
      icon: "swap-horizontal",
      onPress: () => setSheet("own"),
    }),
    ...menu(runsIt && !!organization, {
      label: "Leave the organization",
      icon: "domain-off",
      isDanger: true,
      onPress: () => void leaveOrganizationToo(),
    }),
    ...menu(isMember && !runsIt, { label: "Leave", icon: "logout", isDanger: true, onPress: () => void leave() }),
  ];

  const note = (
    <>
      {asked ? (
        <Banner
          tone="amber"
          icon="clock-outline"
          title={`You asked to join, ${timeAgoInText(asked.sentAt)}`}
          text="You hear the answer in your notifications."
          action={{
            label: "Take it back",
            onPress: () => void attempt(() => takeBackRequest(client, kind, asked.id), "Not changed."),
          }}
          isTall
        />
      ) : null}
      {runsIt && !isVerified ? (
        verification === "unverified" ? (
          <Banner
            tone="blue"
            icon="shield-check-outline"
            title={`Get ${name} verified`}
            text="Add its papers and send them. Then others can join, and it can do business here."
            isTall
          />
        ) : (
          <Standing {...place} subject={`${name} is`} />
        )
      ) : null}
    </>
  );

  const people = isMember ? <PlacePeople key={id} place={place} runsIt={runsIt} joins={joins?.people} /> : null;
  const facilities = isFacility ? null : <OrganizationFacilities place={place} runsIt={runsIt} joins={joins?.facilities} />;
  const papers = runsIt && !isVerified ? <Documents owner={ownerOf(place)} canChange={isOpen} title="Its documents" /> : null;
  const details = <PlaceDetails key={`details ${id}`} place={place} canEdit={runsIt} isMember={isMember} />;
  const delivery = isFacility ? <Delivery place={place} canEdit={runsIt} /> : null;
  const beside = (
    <>
      {runsIt ? <PlaceVisibility place={place} /> : null}
      {runsIt && isVerified ? <PlaceVerification place={place} /> : null}
      {isFacility ? <PlaceOrganization place={place} runsIt={runsIt} /> : null}
      {isFacility && isMember && isVerified ? <PlacePrices place={place} /> : null}
    </>
  );
  const sheets = (
    <>
      {sheet === "own" ? <OwnershipSheet place={place} onClose={() => setSheet(null)} /> : null}
      {sheet === "rate" ? (
        <RateForm
          target={ownerOf(place)}
          name={name}
          summaryKey={placeKeys.one(kind, id)}
          onClose={() => setSheet(null)}
          onDone={() => setSheet(null)}
        />
      ) : null}
    </>
  );

  return {
    id,
    title: name,
    picture: <Avatar name={name} imageUrl={place.imageUrl} size={64} />,
    place: placeWords(place),
    when: isPhone ? (runsIt ? (isFacility ? "You are the owner" : "You run it") : isMember ? "Member" : undefined) : undefined,
    status: (
      <>
        <StatusTag of="kyc" value={verification} />
        {hasRatings && place.ratingCount ? <Stars value={place.rating} count={place.ratingCount} /> : null}
      </>
    ),
    actions,
    lead: note,
    body: isPhone ? (
      <>
        {papers}
        {facilities}
        {people}
        {details}
        {delivery}
        {beside}
        {sheets}
      </>
    ) : (
      <>
        {papers}
        {details}
        {delivery}
        {facilities}
        {people}
        {isNarrow ? beside : null}
        {sheets}
      </>
    ),
    aside: isNarrow ? undefined : beside,
  };
}
