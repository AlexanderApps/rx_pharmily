import { Redirect } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsLive } from "@/shared/hooks/use-is-live";
import { useThemeStore, type ThemeMode } from "@/shared/theme/theme-store";
import { AppLabel, AppTile, APPS, type AppName } from "@/shared/ui/app-label";
import { Avatar } from "@/shared/ui/avatar";
import { Button, FloatingButton, type ButtonKind } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { Count } from "@/shared/ui/count";
import { DateField } from "@/shared/ui/date-field";
import { FiltersInUse } from "@/shared/ui/filters-in-use";
import { IconButton } from "@/shared/ui/icon-button";
import { NumberField } from "@/shared/ui/number-field";
import type { Option } from "@/shared/ui/options";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SearchField } from "@/shared/ui/search-field";
import { SearchPicker } from "@/shared/ui/search-picker";
import { SelectField } from "@/shared/ui/select-field";
import { STATUS_WORDS, type StatusOf } from "@/shared/ui/status-words";
import { SwitchRow } from "@/shared/ui/switch-row";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { TimeLeftBanner } from "@/shared/ui/time-left-banner";
import { Verified } from "@/shared/ui/verified";
import { ViewTabs } from "@/shared/ui/view-tabs";

// Every shared part in one place, for approving how it looks and for checking a change.
// Made-up data only, and never part of a released app.
export default function PartsPage() {
  const isLive = useIsLive();
  if (!__DEV__) return <Redirect href="/" />;
  return isLive ? <Parts /> : null;
}

const HOUR = 60 * 60 * 1000;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function Parts() {
  const { themeMode, setThemeMode } = useThemeStore();
  return (
    <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="items-center px-4 pb-24">
        <View className="w-full max-w-[1240px] gap-5 py-4">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text kind="title" role="heading" className="mr-auto">
              Parts
            </Text>
            <ViewTabs<ThemeMode>
              label="Colours"
              value={themeMode}
              onChange={setThemeMode}
              views={[
                { value: "system", label: "System" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
          </View>
          <View className="gap-5 web:lg:flex-row web:lg:items-start">
            <View className="gap-5 web:lg:min-w-0 web:lg:flex-1">
              <Buttons />
              <Choices />
            </View>
            <View className="gap-5 web:lg:min-w-0 web:lg:flex-1">
              <Fields />
              <Statuses />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View className="gap-3 web:md:rounded-xl web:md:border web:md:border-line web:md:bg-surface web:md:p-6">
      <View>
        <Text kind="section" role="heading">
          {title}
        </Text>
        {note ? <Text tone="quiet">{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <View className="flex-row flex-wrap items-center gap-2.5">{children}</View>
);

/** Side by side on a PC, one under the other on a phone. */
const Pair = ({ children }: { children: ReactNode[] }) => (
  <View className="gap-4 web:md:flex-row">
    {children.map((child, index) => (
      <View key={index} className="min-w-0 web:md:flex-1">
        {child}
      </View>
    ))}
  </View>
);

const KINDS: { kind: ButtonKind; label: string; busy: string }[] = [
  { kind: "main", label: "Publish", busy: "Publishing" },
  { kind: "outline", label: "Edit", busy: "Saving" },
  { kind: "tint", label: "Add item", busy: "Adding" },
  { kind: "plain", label: "Cancel", busy: "Closing" },
  { kind: "danger", label: "Reject", busy: "Saving" },
];

function Buttons() {
  const [isSaved, setIsSaved] = useState(true);
  return (
    <Section title="Buttons" note="Press one: it stays busy until the work is done, so nothing is sent twice.">
      <Row>
        {KINDS.map(({ kind, label, busy }) => (
          <Button key={kind} kind={kind} label={label} busyLabel={busy} onPress={() => wait(1500)} />
        ))}
      </Row>
      <Row>
        {KINDS.map(({ kind, label }) => (
          <Button key={kind} kind={kind} label={label} isDisabled />
        ))}
      </Row>
      <Row>
        <Button label="New RxRFQ" icon="plus" />
        <Button kind="outline" label="Filter" icon="filter-variant" />
        <Button kind="tint" label="Add item" icon="plus" />
        <Button kind="plain" label="Paste a list" icon="clipboard-plus-outline" />
        <Button kind="danger" label="Delete" icon="delete-outline" />
      </Row>
      <Row>
        <IconButton icon="printer-outline" label="Print" />
        <IconButton
          icon={isSaved ? "bookmark" : "bookmark-outline"}
          label="Bookmark"
          isOn={isSaved}
          onPress={() => setIsSaved(!isSaved)}
        />
        <IconButton icon="chat-outline" label="Message" isFilled />
        <IconButton icon="share-outline" label="Share" isDisabled />
      </Row>
      <View className="flex-row gap-2.5">
        <Button kind="outline" label="Save draft" isWide />
        <Button label="Publish" isWide />
      </View>
      <View className="items-end">
        <FloatingButton label="New RxRFQ" icon="plus" onPress={() => {}} />
      </View>
    </Section>
  );
}

const UNITS: Option[] = ["Box", "Bottle", "Vial", "Ampoule", "Strip", "Sachet", "Tube"].map((label) => ({
  value: label.toLowerCase(),
  label,
}));

const MEDICINES: Option[] = [
  ["Amoxicillin 500 mg caps", "Box of 100"],
  ["Amoxicillin 250 mg/5 ml suspension", "Bottle"],
  ["Amoxicillin/clavulanate 625 mg tabs", "Box of 14"],
  ["Azithromycin 500 mg tabs", "Box of 3"],
  ["Artemether/lumefantrine 80/480 mg tabs", "Box of 6"],
  ["Paracetamol 500 mg tabs", "Box of 100"],
  ["Metformin 500 mg tabs", "Box of 100"],
].map(([label, note]) => ({ value: label, label, note }));

async function findMedicine(text: string): Promise<Option[]> {
  await wait(400);
  return MEDICINES.filter((medicine) => medicine.label.toLowerCase().includes(text.toLowerCase()));
}

function Fields() {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("Batch certificates with delivery. Payment within 30 days of invoice.");
  const [password, setPassword] = useState("");
  const [query, setQuery] = useState("");
  const [boxes, setBoxes] = useState(15);
  const [unit, setUnit] = useState<string | null>("box");
  const [medicine, setMedicine] = useState<Option | null>(null);
  const [delivery, setDelivery] = useState<Date | null>(null);
  const [due, setDue] = useState<Date | null>(null);
  const today = new Date();

  return (
    <Section title="Fields" note="The ring goes around the whole field. An error says how to put it right.">
      <SearchField label="Search RxPharmily" value={query} onChange={setQuery} />
      <Pair>
        <TextField
          label="Title"
          placeholder="Malaria season stock"
          help="What suppliers see first"
          value={title}
          onChange={setTitle}
        />
        <TextField label="Facility name" value="Aburi Pharmacy" onChange={() => {}} isLocked help="Verified" />
      </Pair>
      <SearchPicker
        label="Medicine"
        placeholder="Search medicine"
        help="Try amox"
        value={medicine}
        onChange={setMedicine}
        search={findMedicine}
        searchKey={["parts", "medicine"]}
        onUseTyped={(text) => setMedicine({ value: text, label: text })}
      />
      <Pair>
        <NumberField label="Boxes you need" value={boxes} onChange={setBoxes} min={1} max={40} help="40 left to claim" />
        <SelectField label="Unit" value={unit} options={UNITS} onChange={setUnit} />
      </Pair>
      <Pair>
        <TextField
          label="Unit price"
          prefix="GHS"
          placeholder="0.00"
          inputMode="decimal"
          value={price}
          onChange={setPrice}
          error={price ? null : "Enter a price or skip this item"}
        />
        <TextField label="Password" value={password} onChange={setPassword} isSecret autoCapitalize="none" />
      </Pair>
      <Pair>
        <DateField label="Deliver by" value={delivery} onChange={setDelivery} min={today} />
        <DateField label="Quotes due" value={due} onChange={setDue} min={today} hasTime />
      </Pair>
      <TextField label="Terms" value={note} onChange={setNote} isLong isOptional maxLength={500} />
    </Section>
  );
}

function Choices() {
  const [checks, setChecks] = useState([true, false]);
  const [who, setWho] = useState<"all" | "some">("some");
  const [alerts, setAlerts] = useState(true);
  const [phone, setPhone] = useState(false);
  const [view, setView] = useState("market");
  const [filters, setFilters] = useState(["Ashanti", "Over 3 months", "Antibiotics"]);
  return (
    <Section title="Choices">
      <View>
        <Checkbox
          label="Name matches the profile"
          isChecked={checks[0]}
          onChange={(on) => setChecks([on, checks[1]])}
          count={12}
        />
        <Checkbox
          label="Number checked on the register"
          isChecked={checks[1]}
          onChange={(on) => setChecks([checks[0], on])}
          count={3}
        />
        <Checkbox label="Not needed for technicians" isChecked={false} onChange={() => {}} isDisabled />
      </View>
      <RadioCards
        label="Who can see it"
        isRow
        value={who}
        onChange={setWho}
        options={[
          { value: "all", label: "Everyone in the marketplace", help: "All verified facilities can quote" },
          { value: "some", label: "Only some facilities", help: "You choose by type, region or name" },
        ]}
      />
      <View>
        <SwitchRow label="Quote alerts" help="Email and phone when a quote arrives" isOn={alerts} onChange={setAlerts} />
        <View className="h-px bg-line" />
        <SwitchRow label="Show phone number" help="People in the marketplace can see it" isOn={phone} onChange={setPhone} />
      </View>
      <ViewTabs
        label="View"
        value={view}
        onChange={setView}
        views={[
          { value: "market", label: "Market" },
          { value: "requests", label: "My requests" },
          { value: "quotes", label: "My quotes" },
          { value: "awarded", label: "Awarded" },
        ]}
      />
      <FiltersInUse
        filters={filters.map((label) => ({ key: label, label }))}
        onRemove={(key) => setFilters(filters.filter((label) => label !== key))}
        onClear={() => setFilters([])}
      />
    </Section>
  );
}

const STATUS_ROWS: [StatusOf, string][] = [
  ["rxrfq", "RxRFQ"],
  ["quote", "Quote"],
  ["mediscope", "MediScope"],
  ["donation", "Donation"],
  ["request", "Claim or request"],
  ["application", "Job application"],
  ["ad", "Ad"],
  ["kyc", "KYC"],
];

function Statuses() {
  const apps = Object.keys(APPS) as AppName[];
  return (
    <Section title="Statuses and labels" note="Blue is open, amber waiting, green went well, red did not, grey not active.">
      <View>
        {STATUS_ROWS.map(([of, name]) => (
          <View key={of} className="gap-1.5 border-b border-line py-2.5 web:md:flex-row web:md:gap-4">
            <Text className="font-medium web:md:w-[120px]">{name}</Text>
            <View className="min-w-0 flex-row flex-wrap gap-2 web:md:flex-1">
              {Object.entries(STATUS_WORDS[of]).map(([value, word]) => (
                <Tag key={value} {...word} />
              ))}
            </View>
          </View>
        ))}
      </View>
      <Deadlines />
      <Row>
        {apps.map((app) => (
          <AppLabel key={app} app={app} />
        ))}
      </Row>
      <Row>
        {apps.map((app) => (
          <AppTile key={app} app={app} />
        ))}
      </Row>
      <Row>
        <Count value={2} label="unread" />
        <Count value={140} label="unread" />
        <Avatar name="Ama Boateng" color="rgb(29, 78, 216)" size={28} />
        <Avatar name="Kofi Owusu" color="rgb(15, 118, 110)" />
        <Avatar name="Efua Mensah" size={44} />
        <Verified />
      </Row>
    </Section>
  );
}

function Deadlines() {
  const [now] = useState(() => Date.now());
  return (
    <>
      <TimeLeftBanner deadline={new Date(now + 9 * 24 * HOUR)} />
      <TimeLeftBanner
        deadline={new Date(now + 2 * HOUR)}
        note="4 quotes in"
        action={{ label: "Extend", onPress: () => {} }}
      />
      <TimeLeftBanner
        deadline={new Date(now - 26 * HOUR)}
        note="No one was awarded"
        action={{ label: "Reopen", onPress: () => {} }}
      />
    </>
  );
}
