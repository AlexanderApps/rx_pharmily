import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useAppSettings } from "@/features/auth/app-settings";
import { useMe } from "@/features/auth/me";
import { openChat } from "@/features/chat/api";
import { chatHref } from "@/features/chat/chat-href";
import { professionName } from "@/features/profile/words";
import { RateForm } from "@/features/ratings/rate-form";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Avatar } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { DetailRows } from "@/shared/ui/detail-rows";
import { Sheet } from "@/shared/ui/sheet";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Stars } from "@/shared/ui/stars";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { phoneText } from "@/shared/utils/phone-number";
import { usePersonCard, personKey, type Person } from "./api";
import { DELETED_NAME } from "./deleted";
import { closePerson, usePerson } from "./open-person";

/** Someone's profile, opened from their picture or name. Once, in the frame. */
export function PersonSheet() {
  const id = usePerson((state) => state.id);
  return id ? <Opened key={id} id={id} /> : null;
}

function Opened({ id }: { id: string }) {
  const me = useMe();
  const { data: person, error, refetch } = usePersonCard(id);
  const { data: settings } = useAppSettings();
  const [isRating, setIsRating] = useState(false);
  const hasRatings = settings?.hasRatings ?? false;
  const isMe = id === me.id;
  const isGone = person?.name === DELETED_NAME;
  const canChat = me.features.includes("RxChat") && !isMe && !isGone;
  const canRate = hasRatings && !isMe && !isGone;

  if (person && isRating) {
    return (
      <RateForm
        target={{ type: "user", id }}
        name={person.name}
        summaryKey={personKey(id)}
        onClose={closePerson}
        onDone={() => setIsRating(false)}
      />
    );
  }

  const write = async () => {
    try {
      const chatId = await openChat({ personId: id });
      closePerson();
      router.push(chatHref(chatId));
    } catch (failure) {
      toast.error(`The chat didn't open. ${toAppError(failure).message}`);
    }
  };

  return (
    <Sheet
      title={isMe ? "What others see" : "Profile"}
      isOpen
      onClose={closePerson}
      footer={
        person && (canChat || canRate) ? (
          <>
            {canRate ? <Button kind="outline" isWide icon="star-outline" label="Rate" onPress={() => setIsRating(true)} /> : null}
            {canChat ? <Button isWide icon="chat-outline" label="Message" busyLabel="Opening" onPress={write} /> : null}
          </>
        ) : undefined
      }
    >
      {isGone ? (
        <StateView icon="account-off-outline" title="Deleted account" text="This person deleted their account. What they sent for their facility stays." />
      ) : person ? (
        <About person={person} hasRatings={hasRatings} />
      ) : error ? (
        <ErrorView error={toAppError(error)} onRetry={() => void refetch()} />
      ) : (
        <RecordSkeleton />
      )}
    </Sheet>
  );
}

function About({ person, hasRatings }: { person: Person; hasRatings: boolean }) {
  const { data: settings } = useAppSettings();
  const { name, fullName, color, imageUrl, profession, isVerified, bio, rating, ratingCount, phone, email, region, isSuperintendent } = person;
  return (
    <View className="gap-4 px-5 pb-1 pt-1">
      <View className="flex-row items-center gap-3.5">
        <Avatar name={name} color={color} imageUrl={imageUrl} size={64} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text role="heading" aria-level={2} className="!text-[18px] font-semibold !leading-6">
            {settings?.hasTitles ? fullName : name}
          </Text>
          {profession ? <Text tone="quiet">{professionName(profession)}</Text> : null}
          <View className="pt-0.5">
            {isVerified ? (
              <Tag label="Verified" tone="green" icon="shield-check-outline" />
            ) : (
              <Tag label="Not verified" tone="grey" icon="circle-outline" />
            )}
          </View>
        </View>
      </View>
      {bio ? (
        <Text tone="quiet" selectable>
          {bio}
        </Text>
      ) : null}
      {hasRatings ? <Stars value={rating} count={ratingCount} /> : null}
      <DetailRows
        details={[
          { label: "Phone", value: phone ? phoneText(phone) : "Not shown" },
          { label: "Email", value: email ?? "Not shown" },
          ...(region ? [{ label: "Region", value: region }] : []),
          ...(isSuperintendent ? [{ label: "Superintendent", value: "Available" }] : []),
        ]}
      />
    </View>
  );
}
