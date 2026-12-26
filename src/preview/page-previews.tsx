import { router, type Href } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { toast } from "@/shared/hooks/use-toast";
import { FieldRow, FormPage, FormSection } from "@/shared/layout/form-page";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { goBack } from "@/shared/layout/phone-header";
import { WorkTable } from "@/shared/layout/work-table";
import { Banner } from "@/shared/ui/banner";
import { Button } from "@/shared/ui/button";
import { DataTable, TwoLines, type Column } from "@/shared/ui/data-table";
import { DateField } from "@/shared/ui/date-field";
import { Icon } from "@/shared/ui/icon";
import { ListRow } from "@/shared/ui/list-row";
import { NoticeRow } from "@/shared/ui/notice-row";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SearchField } from "@/shared/ui/search-field";
import { StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { ViewTabs } from "@/shared/ui/view-tabs";

const HOME = "/preview" as Href;
const RFQS = { label: "RxRFQs", href: "/preview/rfqs" as Href };
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function NoticesPreview() {
  const { notices, links } = useFrame();
  return (
    <Page
      title="Notifications"
      subtitle={notices.newCount ? `${notices.newCount} new` : undefined}
      back={{ label: "Home", href: HOME }}
      actions={[
        { label: "Mark all read", icon: "check-all", onPress: notices.onReadAll },
        { label: "Settings", icon: "cog-outline", kind: "icon", onPress: () => router.push(links.settings) },
      ]}
    >
      <ScrollView contentContainerClassName="web:md:w-full web:md:max-w-[760px] web:md:self-center web:md:p-6">
        <View className="web:md:overflow-hidden web:md:rounded-xl web:md:border web:md:border-line web:md:bg-surface">
          {notices.items.map(({ id, ...notice }) => (
            <NoticeRow key={id} {...notice} />
          ))}
        </View>
      </ScrollView>
    </Page>
  );
}

interface Facility {
  code: string;
  name: string;
  town: string;
  kind: string;
  sent: string;
  age: number;
}

const FACILITIES: Facility[] = [
  { code: "FAC-0112", name: "Aburi Pharmacy", town: "Aburi", kind: "Pharmacy", sent: "2 days ago", age: 2 },
  { code: "FAC-0113", name: "Harbour Chemists", town: "Tema", kind: "Chemical shop", sent: "Yesterday", age: 1 },
  { code: "FAC-0114", name: "Goldline Wholesale", town: "Accra", kind: "Wholesaler", sent: "6 h ago", age: 0.25 },
  { code: "FAC-0115", name: "Volta Community Clinic", town: "Ho", kind: "Clinic", sent: "1 h ago", age: 0.05 },
];

const COLUMNS: Column<Facility>[] = [
  { key: "name", label: "Facility", grow: 3, sortBy: (row) => row.name, render: (row) => <TwoLines title={row.name} note={row.code} /> },
  { key: "kind", label: "Kind", grow: 2, sortBy: (row) => row.kind, render: (row) => row.kind },
  { key: "town", label: "Town", grow: 1, sortBy: (row) => row.town, render: (row) => row.town },
  { key: "sent", label: "Sent", width: 110, sortBy: (row) => -row.age, render: (row) => row.sent },
];

export function TablePreview() {
  const [view, setView] = useState("waiting");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const rows = view === "waiting" ? FACILITIES.filter((row) => row.name.toLowerCase().includes(text.trim().toLowerCase())) : [];
  return (
    <WorkTable
      page={{
        title: "Facilities",
        subtitle: `${FACILITIES.length} waiting`,
        back: { label: "Admin hub", href: "/preview/admin" as Href },
        actions: [
          { label: "Export", icon: "download-outline", onPress: () => toast.success("List saved") },
          { label: "Print", icon: "printer-outline", onPress: () => {} },
        ],
      }}
      tools={
        <>
          <View className="web:md:mr-auto">
            <ViewTabs
              label="Show"
              value={view}
              onChange={setView}
              views={[
                { value: "waiting", label: "Waiting" },
                { value: "approved", label: "Approved" },
                { value: "rejected", label: "Rejected" },
              ]}
            />
          </View>
          <View className="web:md:w-[280px]">
            <SearchField label="Search facility" value={text} onChange={setText} />
          </View>
        </>
      }
    >
      {rows.length ? (
        <DataTable
          label="Facilities"
          rows={rows}
          columns={COLUMNS}
          keyOf={(row) => row.code}
          nameOf={(row) => row.name}
          selected={selected}
          onSelect={setSelected}
          selectedActions={
            <>
              <Button kind="danger" label="Reject" />
              <Button label="Approve" onPress={() => wait(1200).then(() => toast.success(`${selected.length} approved`))} busyLabel="Approving" />
            </>
          }
          card={(row) => <ListRow top={row.code} title={row.name} note={`${row.kind} · ${row.town}`} end={row.sent} />}
        />
      ) : (
        <StateView icon="domain" title={text ? "No facilities match" : "None here yet"} text="Facilities you decide on will show here." />
      )}
    </WorkTable>
  );
}

const CHECKS = [
  { label: "Every item has a quantity and unit", isDone: true },
  { label: "Delivery date is after the deadline", isDone: true },
  { label: "Choose when quotes are due", isDone: false },
];

export function FormPreview() {
  const [title, setTitle] = useState("Malaria season stock");
  const [due, setDue] = useState<Date | null>(null);
  const [delivery, setDelivery] = useState<Date | null>(null);
  const [terms, setTerms] = useState("");
  const [who, setWho] = useState<"all" | "some">("all");
  const checks = CHECKS.map((check, index) => (index === 2 ? { ...check, isDone: !!due } : check));
  return (
    <FormPage
      page={{
        title: "New RxRFQ",
        subtitle: "Draft saved",
        back: RFQS,
        actions: [
          { label: "Save draft", icon: "content-save-outline", onPhone: "bar", onPress: () => toast.success("Draft saved") },
          {
            label: "Publish",
            icon: "send-outline",
            kind: "main",
            busyLabel: "Publishing",
            lockedReason: due ? undefined : "Choose when quotes are due first",
            onPress: async () => {
              await wait(1200);
              toast.success("RxRFQ published");
              goBack(RFQS.href);
            },
          },
        ],
      }}
      aside={
        <>
          <FormSection title="Who can see it">
            <RadioCards
              label="Who can see it"
              value={who}
              onChange={setWho}
              options={[
                { value: "all", label: "Everyone in the marketplace" },
                { value: "some", label: "Only some facilities" },
              ]}
            />
          </FormSection>
          <FormSection title="Before you publish">
            {checks.map(({ label, isDone }) => (
              <View key={label} className="flex-row items-center gap-2">
                <Icon name={isDone ? "check-circle-outline" : "alert-circle-outline"} size={18} tone={isDone ? "green" : "amber"} />
                <Text className="shrink">{label}</Text>
              </View>
            ))}
          </FormSection>
        </>
      }
    >
      <FormSection title="Details">
        <TextField label="Title" value={title} onChange={setTitle} />
        <FieldRow>
          <DateField label="Quotes due" value={due} onChange={setDue} />
          <DateField label="Deliver by" value={delivery} onChange={setDelivery} />
        </FieldRow>
      </FormSection>
      <FormSection title="Items (0)" action={<Button kind="tint" icon="plus" label="Add item" />}>
        <Text tone="faint">The items table comes with the real RxRFQ form.</Text>
      </FormSection>
      <FormSection title="Terms and notes">
        <TextField label="Terms" value={terms} onChange={setTerms} isOptional isLong />
      </FormSection>
    </FormPage>
  );
}

/** Every other address in the preview's sidebar. */
export function LaterPreview() {
  return (
    <Page title="Not in this preview" back={{ label: "Home", href: HOME }}>
      <View className="p-4 web:md:p-6">
        <Banner tone="blue" icon="information-outline" title="This page comes later." text="Look at Home, RxRFQs, Donations, Facilities, New RxRFQ and Notifications." />
      </View>
    </Page>
  );
}
