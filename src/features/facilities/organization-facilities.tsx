import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { Avatar } from "@/shared/ui/avatar";
import { MenuButton } from "@/shared/ui/menu-button";
import { RowGroup } from "@/shared/ui/row-group";
import { Section } from "@/shared/ui/section";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { JoinRequests } from "./join-requests";
import { leaveOrganization, useOrganizationFacilities, type Joins, type OrganizationFacility } from "./people";
import type { Place } from "./place";
import { placeHref } from "./place-href";

/** The facilities of an organization, for everyone. */
export function OrganizationFacilities({ place, runsIt, joins }: { place: Place; runsIt: boolean; joins?: Joins }) {
  const client = useQueryClient();
  const { data: facilities } = useOrganizationFacilities(place.id, true);

  const remove = async (facility: OrganizationFacility) => {
    const isSure = await confirm({
      title: `Take ${facility.name} out?`,
      message: `It no longer belongs to ${place.name}. It can ask to join again.`,
      confirmLabel: "Take out",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!isSure) return;
    try {
      await leaveOrganization(client, facility.id, false);
      toast.success(`${facility.name} no longer belongs to ${place.name}`);
    } catch (error) {
      toast.error(`Not changed. ${toAppError(error).message}`);
    }
  };

  return (
    <Section title={facilities ? `Facilities (${facilities.length})` : "Facilities"}>
      {joins?.items.length ? <JoinRequests {...joins} /> : null}
      <RowGroup>
        {(facilities ?? []).map((facility) => (
          <View key={facility.id} className="min-h-[58px] flex-row items-center gap-2 py-1.5">
            <Tappable
              href={placeHref("facility", facility.id)}
              className="min-w-0 flex-1 flex-row items-center gap-3 rounded-lg"
              tapClassName="hover:opacity-80 active:opacity-70"
            >
              <Avatar name={facility.name} imageUrl={facility.imageUrl} />
              <View className="min-w-0 flex-1">
                <Text kind="strong" numberOfLines={1}>
                  {facility.name}
                </Text>
                <Text kind="help" tone="faint" numberOfLines={1}>
                  {[facility.address, facility.region].filter(Boolean).join(", ")}
                </Text>
              </View>
            </Tappable>
            {runsIt ? (
              <MenuButton
                label={facility.name}
                items={[
                  { label: "Open its page", icon: "domain", onPress: () => router.push(placeHref("facility", facility.id)) },
                  {
                    label: "Take out of the organization",
                    icon: "domain-off",
                    isDanger: true,
                    onPress: () => void remove(facility),
                  },
                ]}
              />
            ) : null}
          </View>
        ))}
      </RowGroup>
      {facilities && !facilities.length ? <Text tone="faint">No facility belongs to it yet.</Text> : null}
    </Section>
  );
}
