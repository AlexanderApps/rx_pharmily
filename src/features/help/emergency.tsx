import { Linking, View } from "react-native";
import { toast } from "@/shared/hooks/use-toast";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

/** Ghana's number for the ambulance, the police and the fire service. */
const NUMBER = "112";

export const EmergencyNote = () => (
  <Banner tone="red" icon="phone-alert-outline" title="Is it an emergency?" text={`Call ${NUMBER}. Nobody answers here right away.`} isTall />
);

/** In place of the form, when someone may have taken too much. Waiting for an answer could cost a life. */
export function EmergencyPanel() {
  const call = () => {
    Linking.openURL(`tel:${NUMBER}`).catch(() => toast.error(`This device can't call. Use a phone, and call ${NUMBER}.`));
  };
  return (
    <View role="alert" className="gap-2 rounded-2xl border border-red bg-redTint p-4 web:md:rounded-xl">
      <Icon name="alert-octagon-outline" size={30} tone="red" />
      <Text kind="section" tone="red" role="heading" aria-level={2} className="pt-1">
        {"Don't wait for an answer here"}
      </Text>
      <Text>
        If someone may have taken too much, or swallowed something harmful, get help now. Call {NUMBER}, or go to the nearest hospital.
      </Text>
      <Text>Take the pack or the bottle with you.</Text>
      <View className="flex-row pt-1.5">
        <Button kind="delete" icon="phone" label={`Call ${NUMBER}`} isWide onPress={call} />
      </View>
    </View>
  );
}
