import { Link, Redirect } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { useIsLive } from "@/shared/hooks/use-is-live";
import { toast } from "@/shared/hooks/use-toast";
import { useThemeStore, type ThemeMode } from "@/shared/theme/theme-store";
import { AppLabel, AppTile, APPS, type AppName } from "@/shared/ui/app-label";
import { Avatar } from "@/shared/ui/avatar";
import { AppCard, AppGrid, Shortcut } from "@/shared/ui/app-grid";
import { Banner } from "@/shared/ui/banner";
import { BrowseCard } from "@/shared/ui/browse-card";
import { Card } from "@/shared/ui/card";
import { CellInput } from "@/shared/ui/cell-input";
import { DataTable, TwoLines, type Column } from "@/shared/ui/data-table";
import { DetailRows } from "@/shared/ui/detail-rows";
import { Facts } from "@/shared/ui/fact";
import { ListEnd } from "@/shared/ui/list-end";
import { ListRow } from "@/shared/ui/list-row";
import { LockedButton } from "@/shared/ui/locked-button";
import { MarketCard } from "@/shared/ui/market-card";
import { MenuGroup, MenuRow } from "@/shared/ui/menu-group";
import { NoticeRow } from "@/shared/ui/notice-row";
import { PersonRow } from "@/shared/ui/person-row";
import { StatusTag } from "@/shared/ui/status-tag";
import { Cell, HeadCell, TableBox, TableHead, TableRow } from "@/shared/ui/table";
import { formatAmount, parseAmount } from "@/shared/utils/format";
import { Button, FloatingButton, type ButtonKind } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { ChoiceRow } from "@/shared/ui/choice-row";
import { Count } from "@/shared/ui/count";
import { DateField } from "@/shared/ui/date-field";
import { FiltersInUse } from "@/shared/ui/filters-in-use";
import { IconButton } from "@/shared/ui/icon-button";
import { NumberField } from "@/shared/ui/number-field";
import type { Option } from "@/shared/ui/options";
import { MultiSelectField } from "@/shared/ui/multi-select-field";
import { PhotoField } from "@/shared/ui/photo-field";
import { RadioCards } from "@/shared/ui/radio-cards";
import { SearchField } from "@/shared/ui/search-field";
import { SearchPicker } from "@/shared/ui/search-picker";
import { Sheet } from "@/shared/ui/sheet";
import { RowsSkeleton } from "@/shared/ui/skeleton";
import { ErrorView, StateView } from "@/shared/ui/state-view";
import { Toast } from "@/shared/ui/toast";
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
            <Link href="/preview">
              <Text kind="button" tone="primary">
                See the page frames
              </Text>
            </Link>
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
              <Cards />
              <Overlays />
              <Messages />
              <Buttons />
              <Choices />
            </View>
            <View className="gap-5 web:lg:min-w-0 web:lg:flex-1">
              <Tables />
              <States />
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
  { kind: "delete", label: "Delete donation", busy: "Deleting" },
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
  const [kinds, setKinds] = useState(["Medications"]);
  const [photo, setPhoto] = useState<string | null>(null);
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
      <PhotoField label="Photo" prompt="Add a photo of the pack" value={photo} onChange={setPhoto} upload={async (uri) => uri} isOptional />
      <MultiSelectField label="Category" values={kinds} options={["Consumables", "Equipment", "Medications"]} onChange={setKinds} />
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
      <ChoiceRow
        label="Who"
        value={who}
        onChange={setWho}
        options={[
          { value: "all", label: "Everyone", icon: "earth" },
          { value: "some", label: "Some", icon: "account-multiple-outline" },
        ]}
      />
      <ChoiceRow
        label="Who, small"
        isSmall
        value={who}
        onChange={setWho}
        options={[
          { value: "all", label: "Everyone" },
          { value: "some", label: "Some" },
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

const soon = "Tomorrow, 5 pm";

function Cards() {
  const [open, setOpen] = useState("RFQ-0240");
  const [amlodipine, setAmlodipine] = useState(true);
  const [alerts, setAlerts] = useState(true);
  return (
    <Section title="Cards and rows" note="The same facts in the same order, on every screen size.">
      <Text kind="help" tone="faint">
        Feed card, for the phone&apos;s Home
      </Text>
      <Pair>
        <MarketCard
          app="rfq"
          icon="hospital-building"
          title="Quarterly antibiotics restock"
          place="Ridgeview Pharmacy, East Legon"
          facts={[
            { icon: "pill", label: "12 items" },
            { icon: "clock-outline", label: "Tomorrow", isSoon: true },
          ]}
          age="2 h"
          href="/parts"
        />
        <MarketCard
          app="donation"
          title="Amoxicillin 500 mg caps"
          place="Volta Community Clinic, Ho"
          facts={[
            { icon: "package-variant-closed", label: "40 boxes" },
            { icon: "calendar-blank-outline", label: "Mar 2027" },
          ]}
          age="9 h"
          href="/parts"
        />
      </Pair>
      <Text kind="help" tone="faint">
        List: cards on a phone, rows on a PC
      </Text>
      <View className="gap-2.5 web:md:gap-0 web:md:overflow-hidden web:md:rounded-xl web:md:border web:md:border-line">
        {[
          { top: "RFQ-0240", title: "Quarterly antibiotics restock", note: "Ridgeview Pharmacy · 12 items", end: soon, isSoon: true },
          { top: "RFQ-0243", title: "Antimalarials for the rainy season", note: "Savannah Care Pharmacy · 8 items", end: "31 Dec" },
          { top: "RFQ-0254", title: "Contraceptives, second quarter", note: "Lakeside Pharmacy · 4 items", end: "22 Jan", isNew: true },
        ].map((row) => (
          <ListRow key={row.top} {...row} isSelected={open === row.top} onPress={() => setOpen(row.top)} />
        ))}
      </View>
      <Text kind="help" tone="faint">
        Browse
      </Text>
      <Pair>
        <BrowseCard app="donation" icon="pill"
          title="Amlodipine 5 mg tabs"
          amount="65 boxes"
          tag={<Tag label="9 months left" tone="green" icon="calendar-check-outline" />}
          tagNote="Sep 2027"
          place="Ridgeview Pharmacy, East Legon"
          isSelected={amlodipine}
          onPress={() => setAmlodipine(true)}
        />
        <BrowseCard app="donation" icon="pill"
          title="Salbutamol inhaler 100 mcg"
          amount="20 inhalers"
          tag={<Tag label="2 months left" tone="amber" icon="calendar-alert" />}
          tagNote="Feb 2027"
          place="Lakeside Pharmacy, Kumasi"
          isSelected={!amlodipine}
          onPress={() => setAmlodipine(false)}
        />
      </Pair>
      <Pair>
        <Card>
          <View className="flex-row items-center justify-between gap-2">
            <Text kind="strong">Goldline Wholesale</Text>
            <Tag label="Lowest full quote" tone="blue" icon="star-outline" />
          </View>
          <Text kind="title">GHS 18,120.00</Text>
          <View className="py-2">
            <Facts
              facts={[
                { icon: "truck-outline", label: "3 Jan" },
                { icon: "shield-check-outline", label: "18 months" },
              ]}
            />
          </View>
          <View className="flex-row gap-2.5">
            <Button kind="outline" label="See prices" isWide />
            <Button label="Award" isWide />
          </View>
        </Card>
        <DetailRows
          details={[
            { icon: "truck-outline", label: "Delivery", value: "15 Jan 2027" },
            { icon: "shield-check-outline", label: "Shelf life", value: "12 months or more" },
            { icon: "cash", label: "Currency", value: "GHS" },
            { icon: "note-text-outline", label: "Terms", value: "" },
          ]}
        />
      </Pair>
      <Pair>
        <View className="overflow-hidden rounded-2xl border border-line web:md:rounded-xl">
          <PersonRow name="Goldline Wholesale" color="rgb(29, 78, 216)" note="Delivery is free above GHS 20,000" end="18 min" unread={1} onPress={() => {}} />
          <PersonRow name="Ridgeview Pharmacy" color="rgb(15, 118, 110)" note="Can you do 9 of the 12 by Friday?" end="2 min" isSelected onPress={() => {}} />
          <PersonRow name="Kofi Owusu" color="rgb(109, 40, 217)" note="Thanks, I will check the log" end="1 h" onPress={() => {}} />
        </View>
        <MenuGroup title="Account">
          <MenuRow icon="domain" label="My facilities" value="1" href="/parts" />
          <SwitchRow icon="bell-outline" label="Quote alerts" isOn={alerts} onChange={setAlerts} />
          <MenuRow icon="logout" label="Log out" isDanger onPress={() => {}} />
        </MenuGroup>
      </Pair>
    </Section>
  );
}

interface SampleRequest {
  code: string;
  title: string;
  status: "draft" | "published" | "awarded" | "expired";
  quotes: number;
  closes: string;
  closesAt: number;
  isSoon?: boolean;
}

const REQUESTS: SampleRequest[] = [
  { code: "RFQ-0238", title: "Malaria season stock", status: "draft", quotes: 0, closes: "4 Jan", closesAt: 4 },
  { code: "RFQ-0241", title: "Diabetes and hypertension restock", status: "published", quotes: 4, closes: "Today, 6 pm", closesAt: 1, isSoon: true },
  { code: "RFQ-0229", title: "Cold and flu, December", status: "awarded", quotes: 6, closes: "12 Dec", closesAt: 0 },
  { code: "RFQ-0224", title: "Wound care, monthly", status: "expired", quotes: 0, closes: "2 Dec", closesAt: -1 },
];

const REQUEST_COLUMNS: Column<SampleRequest>[] = [
  { key: "title", label: "Request", grow: 3, sortBy: (row) => row.title, render: (row) => <TwoLines title={row.title} note={row.code} /> },
  { key: "status", label: "Status", width: 100, render: (row) => <StatusTag of="rxrfq" value={row.status} /> },
  { key: "quotes", label: "Quotes", width: 60, isEnd: true, sortBy: (row) => row.quotes, render: (row) => row.quotes },
  {
    key: "closes",
    label: "Closes",
    width: 88,
    sortBy: (row) => row.closesAt,
    render: (row) => (
      <Text tone={row.isSoon ? "amber" : "text"} className={row.isSoon ? "font-semibold" : ""}>
        {row.closes}
      </Text>
    ),
  },
];

function Tables() {
  const [selected, setSelected] = useState<string[]>(["RFQ-0238"]);
  const nothing = () => {};
  return (
    <Section title="Tables" note="Click a heading to sort and a row to open it. Phones get cards instead.">
      <DataTable
        label="My requests"
        rows={REQUESTS}
        columns={REQUEST_COLUMNS}
        keyOf={(row) => row.code}
        nameOf={(row) => row.code}
        hrefOf={() => "/parts"}
        menuOf={() => [
          { icon: "content-copy", label: "Copy as new", onPress: nothing },
          { icon: "clock-plus-outline", label: "Extend deadline", onPress: nothing },
          { icon: "printer-outline", label: "Print", onPress: nothing },
          { icon: "delete-outline", label: "Delete", onPress: nothing, isDanger: true },
        ]}
        selected={selected}
        onSelect={setSelected}
        selectedActions={
          <>
            <Button kind="plain" icon="printer-outline" label="Print" />
            <Button kind="danger" label="Delete" />
          </>
        }
        card={(row) => (
          <ListRow
            top={row.code}
            title={row.title}
            note={`${row.quotes} quotes · ${row.closes}`}
            tag={<StatusTag of="rxrfq" value={row.status} />}
            href="/parts"
          />
        )}
      />
      <ListEnd count={REQUESTS.length} list={{ hasMore: false, isLoadingMore: false, moreError: null, retryMore: nothing }} />
      <PriceTable />
    </Section>
  );
}

const LINES = [
  { name: "Amoxicillin 500 mg caps", quantity: "120", price: "38.00" },
  { name: "Azithromycin 500 mg tabs", quantity: "60", price: "24.50" },
  { name: "Doxycycline 100 mg caps", quantity: "75", price: "" },
  { name: "Metronidazole 400 mg tabs", quantity: "110", price: "12.00" },
];

function PriceTable() {
  const [lines, setLines] = useState(LINES);
  const change = (index: number, part: "quantity" | "price", value: string) =>
    setLines(lines.map((line, at) => (at === index ? { ...line, [part]: value } : line)));
  const totals = lines.map((line) => (parseAmount(line.quantity) ?? 0) * (parseAmount(line.price) ?? 0));
  const amount = { width: 104, isEnd: true };
  const quantity = { width: 84, isEnd: true };

  return (
    <View className="hidden web:md:flex">
      <TableBox label="Prices">
        <TableHead>
          <HeadCell label="Item" />
          <HeadCell label="Quantity" {...quantity} />
          <HeadCell label="Unit price, GHS" {...amount} />
          <HeadCell label="Total, GHS" {...amount} />
        </TableHead>
        {lines.map((line, index) => (
          <TableRow key={line.name}>
            <Cell>{line.name}</Cell>
            <Cell {...quantity}>
              <CellInput
                label={`Quantity for ${line.name}`}
                row={index}
                column="quantity"
                value={line.quantity}
                onChange={(value) => change(index, "quantity", value)}
                isNumber
              />
            </Cell>
            <Cell {...amount}>
              <CellInput
                label={`Unit price for ${line.name}`}
                row={index}
                column="price"
                placeholder="0.00"
                value={line.price}
                onChange={(value) => change(index, "price", value)}
                hasError={parseAmount(line.price) === null}
                isNumber
              />
            </Cell>
            <Cell {...amount}>
              <Text tone={totals[index] ? "text" : "faint"} className={`tabular-nums ${totals[index] ? "font-semibold" : ""}`}>
                {formatAmount(totals[index])}
              </Text>
            </Cell>
          </TableRow>
        ))}
        <TableRow isLast>
          <Cell>
            <Text kind="strong">Quote total</Text>
          </Cell>
          <Cell width={160} isEnd>
            <Text kind="section" className="tabular-nums">
              {formatAmount(totals.reduce((sum, total) => sum + total, 0))}
            </Text>
          </Cell>
        </TableRow>
      </TableBox>
    </View>
  );
}

function Overlays() {
  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState<Date | null>(null);
  const [answer, setAnswer] = useState("");
  const close = () => setIsOpen(false);
  return (
    <Section title="Dialogs" note="In the middle on a PC, from the bottom edge on a phone. Esc, the X, a tap outside or a swipe down closes them.">
      <Row>
        <Button kind="outline" label="Extend deadline" onPress={() => setIsOpen(true)} />
        <Button
          kind="outline"
          label="Delete this donation"
          onPress={() => {
            void confirm({
              title: "Delete this donation?",
              message: "40 boxes of Amoxicillin will leave the marketplace. 2 people have asked for some, and they will be told.",
              confirmLabel: "Delete donation",
              cancelLabel: "Keep it",
              destructive: true,
            }).then((isSure) => setAnswer(isSure ? "Deleted" : "Kept"));
          }}
        />
        {answer ? <Text tone="quiet">{answer}</Text> : null}
      </Row>
      <Sheet
        title="Extend deadline"
        note="Suppliers who already quoted keep their quotes."
        isOpen={isOpen}
        onClose={close}
        footer={
          <>
            <Button kind="outline" isWide="phone" label="Cancel" onPress={close} />
            <Button
              isWide="phone"
              label="Extend"
              isDisabled={!date}
              onPress={() => {
                close();
                toast.success("Deadline extended");
              }}
            />
          </>
        }
      >
        <View className="px-5 pb-1 pt-2">
          <DateField label="New date" value={date} onChange={setDate} />
        </View>
      </Sheet>
      <Text kind="help" tone="faint">
        Apps tab and Home shortcuts
      </Text>
      <AppGrid>
        <AppCard label="RxRFQs" icon="file-document-outline" tone="rfq" href="/parts" />
        <AppCard label="MediScope" icon="heart-search" tone="mediscope" href="/parts" />
        <AppCard label="Donations" icon="hand-heart-outline" tone="donation" href="/parts" />
      </AppGrid>
      <View className="flex-row justify-between web:md:justify-start web:md:gap-6">
        <Shortcut label="RxRFQs" icon="file-document-outline" tone="rfq" href="/parts" />
        <Shortcut label="Jobs" icon="briefcase-outline" tone="job" href="/parts" />
        <Shortcut label="Donations" icon="hand-heart-outline" tone="donation" href="/parts" />
        <Shortcut label="MediScope" icon="heart-search" tone="mediscope" href="/parts" />
      </View>
    </Section>
  );
}

function Messages() {
  const nothing = () => {};
  return (
    <Section title="Messages" note="Short ones leave after 5 seconds. Failed ones stay until you act.">
      <Row>
        <Button kind="outline" label="Send one" onPress={() => toast.success("Quote sent to Ridgeview")} />
        <Button
          kind="outline"
          label="Undo one"
          onPress={() => toast.success("Bookmark removed", { label: "Undo", onPress: () => toast.success("Bookmarked again") })}
        />
        <Button
          kind="outline"
          label="Failed one"
          onPress={() => toast.error("Quote not sent", { label: "Try again", onPress: () => toast.success("Quote sent") })}
        />
      </Row>
      <Pair>
        <Toast message={{ id: 1, kind: "good", text: "Quote sent", action: { label: "See it", onPress: nothing } }} onHide={nothing} />
        <Toast message={{ id: 2, kind: "bad", text: "Quote not sent", action: { label: "Try again", onPress: nothing } }} onHide={nothing} />
      </Pair>
      <Banner tone="blue" icon="shield-check-outline" title="Verify your account to send quotes" text="It takes 1 to 2 business days once you send your documents." action={{ label: "Start", onPress: nothing }} isTall />
      <Banner tone="amber" icon="clock-outline" title="Your documents are being checked" text="You can browse in the meantime." isTall />
      <Banner tone="red" icon="alert-circle-outline" title="Your documents were not accepted" text="The photo of your ID was blurred." action={{ label: "Send again", onPress: nothing }} isTall />
      <Banner tone="grey" icon="wifi-off" title="You are offline" text="Showing what was saved at 4:12 pm." action={{ label: "Retry", onPress: nothing }} isTall />
      <View className="overflow-hidden rounded-2xl border border-line web:md:rounded-xl">
        <NoticeRow app="rfq" title="MedReach Supplies sent a quote" note="RFQ-0241 · 5 min" isNew href="/parts" />
        <NoticeRow app="job" title="Your application was shortlisted" note="Locum pharmacist · 2 h" href="/parts" />
        <NoticeRow title="You are verified" note="You can now quote and post · Yesterday" href="/parts" />
      </View>
    </Section>
  );
}

const Boxed = ({ children }: { children: ReactNode }) => (
  <View className="flex-1 justify-center overflow-hidden rounded-2xl border border-line web:md:rounded-xl">{children}</View>
);

function States() {
  const nothing = () => {};
  return (
    <Section title="Nothing to show" note="What it means, and the way forward.">
      <Pair>
        <Boxed>
          <StateView icon="file-document-outline" tone="blue" title="No RxRFQs yet" text="Ask for prices once, and suppliers send you quotes." action={{ label: "New RxRFQ", icon: "plus", onPress: nothing }} />
        </Boxed>
        <Boxed>
          <StateView icon="filter-remove-outline" title="No donations match" text="Nothing in Ashanti expires after 6 months." action={{ label: "Clear filters", kind: "outline", onPress: nothing }} />
        </Boxed>
      </Pair>
      <Pair>
        <Boxed>
          <ErrorView error={new AppError("other", "")} onRetry={nothing} />
        </Boxed>
        <Boxed>
          <ErrorView error={new AppError("offline", "")} onRetry={nothing} />
        </Boxed>
      </Pair>
      <Pair>
        <Boxed>
          <StateView icon="shield-lock-outline" tone="blue" title="Verification needed" text="RxChat is for verified professionals. Send your documents to join." action={{ label: "Get verified", onPress: nothing }} />
        </Boxed>
        <Boxed>
          <StateView icon="account-lock-outline" tone="amber" title="Your account is suspended" text="Until 4 January 2027. Reason: repeated listing reports." action={{ label: "Contact support", kind: "outline", onPress: nothing }} />
        </Boxed>
      </Pair>
      <Text kind="help" tone="faint">
        Loading, and a button you can&apos;t use yet
      </Text>
      <View className="web:md:overflow-hidden web:md:rounded-xl web:md:border web:md:border-line">
        <RowsSkeleton count={3} />
      </View>
      <RowsSkeleton count={1} hasTile />
      <LockedButton label="Award" reason="Only a facility admin can award" />
    </Section>
  );
}
