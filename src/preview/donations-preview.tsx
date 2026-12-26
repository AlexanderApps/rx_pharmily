import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { BrowseAndPanel } from "@/shared/layout/browse-and-panel";
import { goBack } from "@/shared/layout/phone-header";
import { BrowseCard } from "@/shared/ui/browse-card";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { DetailRows } from "@/shared/ui/detail-rows";
import { NumberField } from "@/shared/ui/number-field";
import { PagedListView } from "@/shared/ui/paged-list-view";
import { SearchField } from "@/shared/ui/search-field";
import { Tag, type TagTone } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { ViewTabs } from "@/shared/ui/view-tabs";
import { listOf } from "./rfqs-preview";

const DONATIONS: { id: string; title: string; amount: string; left: string; tone: TagTone; until: string; place: string; region: string }[] = [
  { id: "DON-0031", title: "Amoxicillin 500 mg caps", amount: "40 boxes", left: "3 months left", tone: "amber", until: "Mar 2027", place: "Volta Community Clinic, Ho", region: "Volta" },
  { id: "DON-0032", title: "ORS sachets", amount: "200 packs", left: "6 months left", tone: "amber", until: "Jun 2027", place: "Harbour Chemists, Tema", region: "Greater Accra" },
  { id: "DON-0033", title: "Surgical gloves, medium", amount: "90 boxes", left: "23 months left", tone: "green", until: "Nov 2028", place: "Lakeside Pharmacy, Kumasi", region: "Ashanti" },
  { id: "DON-0034", title: "Amlodipine 5 mg tabs", amount: "65 boxes", left: "9 months left", tone: "green", until: "Sep 2027", place: "Ridgeview Pharmacy, East Legon", region: "Greater Accra" },
  { id: "DON-0035", title: "Zinc sulfate 20 mg tabs", amount: "150 packs", left: "2 months left", tone: "red", until: "Feb 2027", place: "Savannah Care Pharmacy, Tamale", region: "Northern" },
  { id: "DON-0036", title: "Paracetamol syrup", amount: "48 bottles", left: "8 months left", tone: "green", until: "Aug 2027", place: "Volta Community Clinic, Ho", region: "Volta" },
  { id: "DON-0037", title: "Salbutamol inhaler", amount: "24 units", left: "5 months left", tone: "amber", until: "May 2027", place: "Harbour Chemists, Tema", region: "Greater Accra" },
  { id: "DON-0038", title: "Metformin 500 mg tabs", amount: "110 boxes", left: "12 months left", tone: "green", until: "Dec 2027", place: "Lakeside Pharmacy, Kumasi", region: "Ashanti" },
];

const REGIONS = ["Greater Accra", "Ashanti", "Volta", "Northern"];

export function DonationsPreview() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [text, setText] = useState("");
  const [regions, setRegions] = useState<string[]>([]);
  const [view, setView] = useState("available");
  const [boxes, setBoxes] = useState(15);
  const [note, setNote] = useState("");

  const found = DONATIONS.filter(
    (row) => (!regions.length || regions.includes(row.region)) && row.title.toLowerCase().includes(text.trim().toLowerCase()),
  );
  const open = DONATIONS.find((row) => row.id === id);
  const clear = () => {
    setRegions([]);
    setText("");
  };
  const close = () => goBack("/preview/donations" as Href);

  return (
    <BrowseAndPanel
      page={{
        title: "Donations",
        actions: [{ label: "Give a donation", icon: "plus", hasIcon: true, onPress: () => {} }],
      }}
      search={<SearchField label="Search medicine or facility" value={text} onChange={setText} />}
      tools={
        <>
          <Text kind="help" tone="faint">{`${found.length} available`}</Text>
          <Button kind="outline" icon="swap-horizontal" label="Nearest first" />
        </>
      }
      views={
        <ViewTabs
          label="Show"
          value={view}
          onChange={setView}
          views={[
            { value: "available", label: "Available" },
            { value: "mine", label: "My donations" },
            { value: "claims", label: "My claims" },
          ]}
        />
      }
      filters={{
        count: regions.length,
        found: found.length,
        onClear: clear,
        body: (
          <View role="group" aria-label="Region">
            <Text kind="label" tone="quiet" className="pb-1 web:md:font-semibold">
              Region
            </Text>
            {REGIONS.map((region) => (
              <Checkbox
                key={region}
                label={region}
                count={DONATIONS.filter((row) => row.region === region).length}
                isChecked={regions.includes(region)}
                onChange={(isChecked) => setRegions(isChecked ? [...regions, region] : regions.filter((name) => name !== region))}
              />
            ))}
          </View>
        ),
      }}
      onClosePanel={close}
      panel={
        open
          ? {
              code: open.id,
              title: open.title,
              actions: [
                {
                  label: "Delete",
                  icon: "delete-outline",
                  kind: "danger",
                  onPress: async () => {
                    const isSure = await confirm({
                      title: "Delete this donation?",
                      message: `${open.amount} of ${open.title} will leave the marketplace. 2 people have asked for some, and they will be told.`,
                      confirmLabel: "Delete donation",
                      cancelLabel: "Keep it",
                      destructive: true,
                    });
                    if (isSure) toast.success("Donation deleted");
                  },
                },
                { label: "Send claim", icon: "send-outline", kind: "main", onPress: () => toast.success("Claim sent") },
              ],
              body: (
                <>
                  <DetailRows
                    details={[
                      { label: "From", value: open.place.split(", ")[0] },
                      { label: "Where", value: open.place.split(", ")[1] },
                      { label: "Expires", value: open.until },
                      { label: "Left to claim", value: open.amount },
                    ]}
                  />
                  <Text tone="quiet">Surplus after a stock count. Kept below 25 °C, boxes unopened. Collection only.</Text>
                  <NumberField label="Boxes you need" value={boxes} onChange={setBoxes} min={1} max={40} />
                  <TextField label="Note to the clinic" value={note} onChange={setNote} isOptional />
                </>
              ),
            }
          : null
      }
    >
      <PagedListView
        list={listOf(found)}
        keyOf={(row) => row.id}
        isGrid
        empty={{
          icon: "filter-remove-outline",
          title: "No donations match",
          text: "Try another region, or fewer words.",
          action: { label: "Clear filters", kind: "outline", onPress: clear },
        }}
        renderItem={(row) => (
          <BrowseCard
            title={row.title}
            amount={row.amount}
            tag={<Tag label={row.left} tone={row.tone} icon="calendar-blank-outline" />}
            tagNote={row.until}
            place={row.place}
            isSelected={row.id === id}
            onPress={() => (id ? router.setParams({ id: row.id }) : router.push(`/preview/donations?id=${row.id}` as Href))}
          />
        )}
      />
    </BrowseAndPanel>
  );
}
