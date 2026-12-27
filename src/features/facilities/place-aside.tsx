import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { View } from "react-native";
import { priceKeys } from "@/features/price-lists/api";
import { useDocuments } from "@/features/verification/api";
import { runCount } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { Avatar } from "@/shared/ui/avatar";
import { DetailRows } from "@/shared/ui/detail-rows";
import { Icon } from "@/shared/ui/icon";
import { RowGroup } from "@/shared/ui/row-group";
import { Section } from "@/shared/ui/section";
import { STATUS_WORDS } from "@/shared/ui/status-words";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Tappable } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { formatDate, formatShortDate } from "@/shared/utils/format-date";
import { useChangePlace } from "./change-place";
import { useAskedOrganization } from "./people";
import { ownerOf, type Place } from "./place";
import { placeHref } from "./place-href";

/** These apply straight away. */
export function PlaceVisibility({ place }: { place: Place }) {
  const { toggle } = useChangePlace(place);
  const who = (isShown: boolean) => (isShown ? "Anyone who is signed in can see it" : "Only you and the admins see it");
  return (
    <Section title="What others see">
      <RowGroup>
        <SwitchRow label="Email" help={who(place.showEmail)} isOn={place.showEmail} onChange={(isOn) => void toggle("showEmail", isOn)} />
        <SwitchRow label="Phone" help={who(place.showPhone)} isOn={place.showPhone} onChange={(isOn) => void toggle("showPhone", isOn)} />
      </RowGroup>
    </Section>
  );
}

export function PlaceVerification({ place }: { place: Place }) {
  const { data: documents } = useDocuments(ownerOf(place));
  return (
    <Section title="Verification">
      <DetailRows
        details={[
          { label: "Status", value: STATUS_WORDS.kyc[place.verification].label },
          ...(place.decidedAt ? [{ label: "Since", value: formatDate(place.decidedAt) }] : []),
          ...(documents ? [{ label: "Documents", value: String(documents.length) }] : []),
        ]}
      />
    </Section>
  );
}

/** What a facility belongs to, or asked to. */
export function PlaceOrganization({ place, runsIt }: { place: Place; runsIt: boolean }) {
  const { organization, id, verification } = place;
  const { data: asked = [] } = useAskedOrganization(id, runsIt && !organization);
  if (!organization && !runsIt) return null;
  return (
    <Section title="Organization">
      {organization ? (
        <RowGroup>
          <Tappable
            href={placeHref("organization", organization.id)}
            className="min-h-12 flex-row items-center gap-2.5 rounded-lg py-1.5"
            tapClassName="hover:opacity-80 active:opacity-70"
          >
            <Avatar name={organization.name} imageUrl={organization.imageUrl} />
            <Text className="min-w-0 flex-1 font-medium">{organization.name}</Text>
            <Icon name="chevron-right" size={18} tone="faint" />
          </Tappable>
        </RowGroup>
      ) : (
        <View className="gap-1.5">
          {asked.map(({ id: askedId, name, sentAt }) => (
            <Text key={askedId} tone="quiet">
              You asked to join {name}, {formatShortDate(sentAt)}.
            </Text>
          ))}
          {asked.length ? null : <Text tone="faint">It belongs to none.</Text>}
          {verification === "verified" ? (
            <TextLink label="Join an organization" href={`/facilities/join?kind=organization&for=${id}` as Href} />
          ) : null}
        </View>
      )}
    </Section>
  );
}

function usePriceListCounts(facilityId: string) {
  return useQuery({
    queryKey: priceKeys.counts(facilityId),
    queryFn: async ({ signal }) => {
      const only = { count: "exact", head: true } as const;
      const lists = () => supabase.from("price_templates").select("id", only).eq("facility_id", facilityId);
      const [erpLists, uploaded, erpItems] = await Promise.all([
        runCount("synced price lists", lists().eq("source", "erpnext").abortSignal(signal)),
        runCount("uploaded price lists", lists().neq("source", "erpnext").abortSignal(signal)),
        runCount(
          "synced prices",
          supabase
            .from("price_template_items")
            .select("id, list:price_templates!inner(facility_id, source)", only)
            .eq("list.facility_id", facilityId)
            .eq("list.source", "erpnext")
            .eq("is_active", true)
            .abortSignal(signal),
        ),
      ]);
      return { hasErp: erpLists > 0, uploaded, erpItems };
    },
  });
}

/** For everyone who works at the facility. */
export function PlacePrices({ place }: { place: Place }) {
  const { data } = usePriceListCounts(place.id);
  return (
    <Section title="Price lists">
      {data ? (
        <DetailRows
          details={[
            ...(data.hasErp ? [{ label: "From your ERP", value: `${data.erpItems.toLocaleString("en")} items` }] : []),
            { label: "Uploaded", value: !data.uploaded ? "None" : data.uploaded === 1 ? "1 list" : `${data.uploaded} lists` },
          ]}
        />
      ) : null}
      <View className="flex-row pt-1">
        <TextLink label="Open price lists" href={`/price-lists?facility=${place.id}` as Href} />
      </View>
    </Section>
  );
}

