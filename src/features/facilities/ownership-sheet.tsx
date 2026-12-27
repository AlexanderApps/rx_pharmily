import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useState } from "react";
import { View } from "react-native";
import { useMe } from "@/features/auth/me";
import { AddPhoto } from "@/features/media/add-photo";
import { toAppError } from "@/lib/app-error";
import { addRow } from "@/lib/change-rows";
import { newPlaceIn, storeAt } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { toast } from "@/shared/hooks/use-toast";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/icon-button";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { formatShortDate } from "@/shared/utils/format-date";
import { newId } from "@/shared/utils/new-id";
import { placeKeys, type Place } from "./place";

const BUCKET = "ownership-transfer-documents";

interface Paper {
  name: string;
  /** On this phone or computer, until it is sent. */
  uri: string;
  /** Where it goes. */
  place: string;
}

const keyOf = ({ kind, id }: Place) => [...placeKeys.one(kind, id), "ownership"];

/** When this person asked, and waits. */
function useAskedOwnership(place: Place) {
  const { id: userId } = useMe();
  return useQuery({
    queryKey: keyOf(place),
    queryFn: async ({ signal }) => {
      const rows = await run<{ created_at: string }[]>(
        "ownership request",
        supabase
          .from("ownership_transfer_requests")
          .select("created_at")
          .eq("entity_type", place.kind)
          .eq("entity_id", place.id)
          .eq("requested_by", userId)
          .eq("status", "pending")
          // The previous app left empty ones behind, which nobody can answer.
          .neq("reason", "")
          .order("created_at", { ascending: false })
          .limit(1)
          .abortSignal(signal),
      );
      return rows[0]?.created_at ?? null;
    },
  });
}

/** For someone who took a facility or organization over. An admin decides. */
export function OwnershipSheet({ place, onClose }: { place: Place; onClose: () => void }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const { data: askedAt } = useAskedOwnership(place);
  const [id] = useState(newId);
  const [reason, setReason] = useState("");
  const [papers, setPapers] = useState<Paper[]>([]);
  // A second try goes on with the photos that didn't arrive.
  const [stored, setStored] = useState<string[]>([]);

  const send = async () => {
    try {
      // The photos can only be stored for a request that is there, so it says beforehand where they will be.
      await addRow("ownership_transfer_requests", "ask for ownership", {
        id,
        entity_type: place.kind,
        entity_id: place.id,
        requested_by: userId,
        reason: reason.trim(),
        supporting_documents: papers.map(({ name, place: uri }) => ({ name, uri })),
      });
      for (const paper of papers) {
        if (stored.includes(paper.place)) continue;
        await storeAt(BUCKET, paper.place, paper.uri);
        setStored((before) => [...before, paper.place]);
      }
    } catch (error) {
      toast.error(`Not everything was sent. Try again. ${toAppError(error).message}`);
      return;
    }
    await run(
      "log the ownership request",
      supabase.from("ownership_transfer_events").insert({ request_id: id, event_type: "submitted", actor_id: userId }),
    ).catch(() => {});
    await client.invalidateQueries({ queryKey: keyOf(place) });
    onClose();
    toast.success("Sent. An admin looks at it, and you hear from us.");
  };

  if (askedAt) {
    return (
      <Sheet title={`Run ${place.name}`} isOpen onClose={onClose}>
        <View className="px-5 pt-1">
          <Banner
            tone="amber"
            icon="clock-outline"
            title="An admin is looking at your request"
            text={`Sent ${formatShortDate(askedAt)}.`}
            isTall
          />
        </View>
      </Sheet>
    );
  }
  return (
    <Sheet
      title={`Run ${place.name}`}
      note="Did you take it over? An admin decides, and whoever runs it now becomes a member."
      isOpen
      isWide
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button
            isWide="phone"
            label="Send to an admin"
            busyLabel="Sending"
            isDisabled={!reason.trim() || !papers.length}
            onPress={send}
          />
        </>
      }
    >
      <View className="gap-4 px-5 pb-1 pt-1">
        <TextField
          label="What changed?"
          placeholder="I bought the pharmacy on 1 December."
          isLong
          isLow
          maxLength={500}
          value={reason}
          onChange={setReason}
        />
        <View className="gap-2">
          <Text kind="label" tone="quiet">
            Papers that show it
          </Text>
          {papers.map((paper) => (
            <View key={paper.place} className="flex-row items-center gap-3 border-b border-line pb-2">
              <Image source={paper.uri} style={{ width: 40, height: 40, borderRadius: 10 }} contentFit="cover" alt="" />
              <Text numberOfLines={1} className="min-w-0 flex-1">
                {paper.name}
              </Text>
              <IconButton
                icon="close"
                label={`Remove ${paper.name}`}
                onPress={() => setPapers(papers.filter((one) => one !== paper))}
              />
            </View>
          ))}
          <AddPhoto
            label={papers.length ? "Add another photo" : "Add a photo, such as the sale agreement"}
            store={async (uri, name) => {
              setPapers((before) => [...before, { name, uri, place: newPlaceIn(id, name) }]);
              return { ok: true, url: uri };
            }}
          />
        </View>
      </View>
    </Sheet>
  );
}
