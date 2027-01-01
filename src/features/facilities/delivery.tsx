import { useState } from "react";
import { View } from "react-native";
import type { FacilityDeliveryOption } from "@/features/profile/types/profile.types";
import { useNames } from "@/features/reference-data/api";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { MultiSelectField } from "@/shared/ui/multi-select-field";
import { Section } from "@/shared/ui/section";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import { useChangePlace } from "./change-place";
import type { Place } from "./place";

const WAYS: Record<FacilityDeliveryOption, string> = {
  Pickup: "Pickup",
  "Home Delivery": "Home delivery",
  "Courier Delivery": "Courier delivery",
  "Same-Day Delivery": "Same-day delivery",
};

const wayName = (way: string): string => WAYS[way as FacilityDeliveryOption] ?? way;

/** How a facility delivers and which insurance it takes. Its owner changes it without an admin. */
export function Delivery({ place, canEdit }: { place: Place; canEdit: boolean }) {
  const [isEditing, setIsEditing] = useState(false);
  const { delivery, insurance } = place;
  if (!canEdit && !delivery.length && !insurance.length) return null;
  return (
    <Section
      title="Delivery and insurance"
      action={canEdit ? <Button kind="plain" icon="pencil-outline" label="Edit" onPress={() => setIsEditing(true)} /> : undefined}
    >
      <Pills label={canEdit ? "How you deliver" : "How they deliver"} words={delivery.map(wayName)} />
      <Pills label={canEdit ? "Insurance you accept" : "Insurance they accept"} words={insurance} />
      {isEditing ? <DeliverySheet place={place} onClose={() => setIsEditing(false)} /> : null}
    </Section>
  );
}

function Pills({ label, words }: { label: string; words: string[] }) {
  return (
    <View className="gap-1.5 pb-1">
      <Text kind="help" tone="faint">
        {label}
      </Text>
      {words.length ? (
        <View className="flex-row flex-wrap gap-1.5">
          {[...new Set(words)].map((word) => (
            <View key={word} className="rounded-full bg-sunken px-2.5 py-1">
              <Text kind="help" tone="quiet" className="font-medium">
                {word}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text tone="faint">Not given</Text>
      )}
    </View>
  );
}

function DeliverySheet({ place, onClose }: { place: Place; onClose: () => void }) {
  const [delivery, setDelivery] = useState(place.delivery);
  const [insurance, setInsurance] = useState(place.insurance);
  const insurers = useNames("insurance_providers");
  const { save } = useChangePlace(place);

  const finish = async () => {
    try {
      await save("delivery and insurance", { delivery_options: delivery, insurance_accepted: insurance });
      onClose();
      toast.success("Saved");
    } catch (error) {
      toast.error(`Not saved. ${toAppError(error).message}`);
    }
  };

  return (
    <Sheet
      title="Delivery and insurance"
      isOpen
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button isWide="phone" label="Save" busyLabel="Saving" onPress={finish} />
        </>
      }
    >
      <View className="gap-4 px-5 pb-1 pt-1">
        <View role="group" aria-label="How you deliver">
          <Text kind="label" tone="quiet" className="pb-1">
            How you deliver
          </Text>
          {Object.entries(WAYS).map(([way, label]) => (
            <Checkbox
              key={way}
              label={label}
              isChecked={delivery.includes(way)}
              onChange={(isChecked) => setDelivery(isChecked ? [...delivery, way] : delivery.filter((one) => one !== way))}
            />
          ))}
        </View>
        <MultiSelectField label="Insurance you accept" isOptional values={insurance} options={insurers} onChange={setInsurance} />
      </View>
    </Sheet>
  );
}
