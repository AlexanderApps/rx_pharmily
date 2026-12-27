import { useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useState } from "react";
import { View } from "react-native";
import { openPerson } from "@/features/people/open-person";
import { professionName } from "@/features/profile/words";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { Avatar } from "@/shared/ui/avatar";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { MenuButton } from "@/shared/ui/menu-button";
import { RowGroup } from "@/shared/ui/row-group";
import { Section } from "@/shared/ui/section";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { Tag } from "@/shared/ui/tag";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { JoinRequests } from "./join-requests";
import { endMembership, usePlacePeople, type Joins, type PlacePerson } from "./people";
import type { Place } from "./place";

const FIRST = 5;

/** Everyone who belongs to it. Whoever runs it can take people out. */
export function PlacePeople({ place, runsIt, joins }: { place: Place; runsIt: boolean; joins?: Joins }) {
  const { kind, id, name } = place;
  const client = useQueryClient();
  const { data: people, error, refetch } = usePlacePeople(kind, id, true);
  const [isWhole, setIsWhole] = useState(false);

  const remove = async (person: PlacePerson) => {
    const isSure = await confirm({
      title: `Take ${person.name} out?`,
      message: `They can no longer act for ${name}. What they made for it stays.`,
      confirmLabel: "Take out",
      cancelLabel: "Keep them",
      destructive: true,
    });
    if (!isSure) return;
    try {
      await endMembership(client, kind, person.membershipId);
      toast.success(`${person.name} no longer belongs to ${name}`);
    } catch (failure) {
      toast.error(`Not changed. ${toAppError(failure).message}`);
    }
  };

  const heading = kind === "facility" ? "People" : "People who run it";
  const shown = isWhole ? people : people?.slice(0, FIRST);
  return (
    <Section
      title={people ? `${heading} (${people.length})` : heading}
      action={
        people && people.length > FIRST ? (
          <Button kind="link" label={isWhole ? "Show fewer" : `Show all ${people.length}`} onPress={() => setIsWhole(!isWhole)} />
        ) : undefined
      }
    >
      {joins?.items.length ? <JoinRequests {...joins} /> : null}
      {shown ? (
        <RowGroup>
          {shown.map((person) => (
            <View key={person.membershipId} className="min-h-[58px] flex-row items-center gap-2 py-1.5">
              <Tappable
                onPress={person.isErp ? undefined : () => openPerson(person.userId)}
                label={`About ${person.name}`}
                className="min-w-0 flex-1 flex-row items-center gap-3 rounded-lg"
                tapClassName="hover:opacity-80 active:opacity-70"
              >
                <Avatar name={person.name} color={person.color} imageUrl={person.imageUrl} />
                <View className="min-w-0 flex-1">
                  <Text kind="strong" numberOfLines={1}>
                    {person.name}
                  </Text>
                  <Text kind="help" tone="faint" numberOfLines={1}>
                    {person.isErp
                      ? "Keeps your prices and quotes in step with your ERP"
                      : [professionName(person.profession), person.runsIt ? "" : `since ${dayjs(person.since).format("MMM YYYY")}`]
                          .filter(Boolean)
                          .join(", ")}
                  </Text>
                </View>
              </Tappable>
              {person.runsIt ? (
                <View>
                  <Tag label={kind === "facility" ? "Owner" : "Admin"} tone="blue" icon="account-star-outline" />
                </View>
              ) : person.isErp ? (
                <View>
                  <Tag label="ERP" tone="grey" icon="sync" />
                </View>
              ) : runsIt ? (
                <MenuButton
                  label={person.name}
                  items={[
                    { label: "See profile", icon: "account-outline", onPress: () => openPerson(person.userId) },
                    {
                      label: `Take out of ${kind === "facility" ? "the facility" : "the organization"}`,
                      icon: "account-remove-outline",
                      isDanger: true,
                      onPress: () => void remove(person),
                    },
                  ]}
                />
              ) : null}
            </View>
          ))}
        </RowGroup>
      ) : error ? (
        <Banner tone="red" icon="alert-circle-outline" title="The people didn't load." action={{ label: "Try again", onPress: () => void refetch() }} />
      ) : (
        <RowsSkeleton count={3} />
      )}
    </Section>
  );
}
