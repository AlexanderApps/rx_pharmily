import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { openPerson } from "@/features/people/open-person";
import { professionName } from "@/features/profile/words";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Avatar } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { Tag } from "@/shared/ui/tag";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { timeAgoInText } from "@/shared/utils/time-ago";
import { decideJoin, type JoinRequest, type Joins } from "./people";

/** People, or facilities, that ask to join. Whoever may decide gets the two buttons. */
export function JoinRequests({ items, canDecide }: Joins) {
  const client = useQueryClient();
  const [declining, setDeclining] = useState<JoinRequest | null>(null);

  const decide = async (request: JoinRequest, isApproved: boolean, reason?: string) => {
    try {
      await decideJoin(client, request, isApproved, reason);
    } catch (error) {
      const { message, detail } = toAppError(error);
      toast.error(/already/.test(detail) ? detail : `Not saved. ${message}`);
      return;
    }
    setDeclining(null);
    toast.success(isApproved ? `${request.name} has joined` : `${request.name} hears that it's a no`);
  };

  return (
    <>
      {items.map((request) => {
        const { id, kind, name, color, imageUrl, person, personId, profession, isVerified, sentAt } = request;
        const isFacility = kind === "organization_facility";
        const about = [
          isFacility ? `Asked by ${person}` : professionName(profession),
          isVerified ? "verified" : "not verified",
          timeAgoInText(sentAt),
        ];
        return (
          <View
            key={id}
            className="flex-row flex-wrap items-center gap-3 rounded-2xl border border-line bg-card p-3.5 web:md:rounded-[10px] web:md:bg-page web:md:py-3"
          >
            <Tappable
              onPress={() => openPerson(personId)}
              label={`${name} wants to join. About ${person}`}
              className="min-w-[200px] flex-1 flex-row items-center gap-3 rounded-lg"
              tapClassName="hover:opacity-80 active:opacity-70"
            >
              <Avatar name={name} color={color} imageUrl={imageUrl} />
              <View className="min-w-0 flex-1">
                <Text kind="strong">{name} wants to join</Text>
                <Text kind="help" tone="faint">
                  {about.filter(Boolean).join(" · ")}
                </Text>
              </View>
            </Tappable>
            {canDecide ? (
              <View className="w-full flex-row gap-2 web:md:w-auto">
                <Button kind="danger" label="Decline" isWide="phone" onPress={() => setDeclining(request)} />
                <Button
                  kind="tint"
                  label="Approve"
                  busyLabel="Approving"
                  isWide="phone"
                  onPress={() => decide(request, true)}
                />
              </View>
            ) : (
              <View>
                <Tag label="An admin decides" tone="amber" icon="clock-outline" />
              </View>
            )}
          </View>
        );
      })}
      {declining ? (
        <DeclineSheet
          name={declining.name}
          onClose={() => setDeclining(null)}
          onDecline={(reason) => decide(declining, false, reason)}
        />
      ) : null}
    </>
  );
}

function DeclineSheet({ name, onClose, onDecline }: { name: string; onClose: () => void; onDecline: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState("");
  return (
    <Sheet
      title={`Decline ${name}?`}
      note="They get a notification. They can ask again."
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button kind="delete" isWide="phone" label="Decline" busyLabel="Declining" onPress={() => onDecline(reason)} />
        </>
      }
    >
      <View className="px-5 pb-1 pt-2">
        <TextField
          label="Why"
          help="It goes with the notification."
          isOptional
          isLong
          isLow
          maxLength={300}
          value={reason}
          onChange={setReason}
        />
      </View>
    </Sheet>
  );
}
