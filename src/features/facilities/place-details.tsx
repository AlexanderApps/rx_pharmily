import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { AskChangeDialog } from "@/features/profile-updates/ask-change-dialog";
import { useLastRequest } from "@/features/profile-updates/api";
import { CHECKED_FIELDS } from "@/features/profile-updates/fields";
import { PhoneCodeSheet } from "@/features/profile/phone-code-sheet";
import { useLayout } from "@/shared/layout/use-layout";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/detail-grid";
import type { Detail } from "@/shared/ui/detail-rows";
import { Section } from "@/shared/ui/section";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { phoneText } from "@/shared/utils/phone-number";
import { placeValues, useChangePlace } from "./change-place";
import { ownerOf, refreshPlaces, typeWords, type Place } from "./place";

interface PlaceDetailsProps {
  place: Place;
  /** Only for whoever runs it. */
  canEdit: boolean;
  isMember: boolean;
}

/** The facts an admin checks. Free to change until then, and by request afterwards. */
export function PlaceDetails({ place, canEdit, isMember }: PlaceDetailsProps) {
  const { kind, id, name, phone, verification } = place;
  const isPhone = useLayout() === "phone";
  const client = useQueryClient();
  const isVerified = verification === "verified";
  const { data: last, isPending } = useLastRequest(ownerOf(place), canEdit && isVerified);
  const { saveDetails } = useChangePlace(place);
  const [isAsking, setIsAsking] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  // While its papers are with an admin, nothing changes under their eyes.
  const canChange = canEdit && (isVerified ? !isPending && last?.state !== "waiting" : verification !== "pending");
  const hidden = "Not shown";
  const rows: Detail[] = [
    { label: "Type", value: typeWords(place.types) },
    ...(isMember ? [{ label: "Registration number", value: place.registrationNumber }] : []),
    { label: "Address", value: place.address },
    { label: "Region", value: place.region },
    { label: kind === "facility" ? "Ghana Post GPS" : "Headquarters, Ghana Post GPS", value: place.location },
    {
      label: "Phone",
      value: phone ? (
        <PhoneValue place={place} onConfirm={canEdit ? () => setIsConfirming(true) : undefined} />
      ) : place.showPhone || canEdit ? (
        ""
      ) : (
        hidden
      ),
    },
    { label: "Email", value: place.email || (place.showEmail || canEdit ? "" : hidden) },
  ];

  return (
    <Section
      title="Details"
      action={
        canChange ? (
          <Button
            kind={isPhone ? "link" : "outline"}
            label={isVerified ? "Ask for a change" : "Edit the details"}
            onPress={() => (isPhone ? router.push(`/facilities/change?kind=${kind}&id=${id}`) : setIsAsking(true))}
          />
        ) : undefined
      }
    >
      {last?.state === "waiting" ? (
        <Banner
          tone="amber"
          icon="clock-outline"
          title="An admin is looking at your change"
          text={`${CHECKED_FIELDS[kind]
            .filter(({ key }) => last.keys.includes(key))
            .map(({ label }) => label)
            .join(", ")}, sent ${formatShortDate(last.sentAt)}.`}
          isTall
        />
      ) : last?.state === "refused" ? (
        <Banner tone="red" icon="close-circle-outline" title="Your last change was not accepted" text={last.reason ?? undefined} isTall />
      ) : null}
      <DetailGrid details={rows} />
      <AskChangeDialog
        owner={ownerOf(place)}
        now={placeValues(place)}
        onSave={isVerified ? undefined : saveDetails}
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
      />
      <PhoneCodeSheet
        owner={ownerOf(place)}
        phone={phoneText(phone)}
        whose={name}
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirmed={() => refreshPlaces(client)}
      />
    </Section>
  );
}

function PhoneValue({ place, onConfirm }: { place: Place; onConfirm?: () => void }) {
  return (
    <View className="flex-row flex-wrap items-center justify-end gap-2 web:md:justify-start">
      <Text selectable className="font-semibold tabular-nums web:md:font-medium">
        {phoneText(place.phone)}
      </Text>
      {place.isPhoneVerified ? (
        <Tag label="Confirmed" tone="green" icon="shield-check-outline" />
      ) : onConfirm && place.isPhoneApproved ? (
        <Button kind="tint" label="Confirm it" onPress={onConfirm} />
      ) : null}
    </View>
  );
}
