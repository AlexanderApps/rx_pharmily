/** A column of one of the lists. The first one is what gets saved where it is chosen. */
export interface ListColumn {
  key: string;
  label: string;
  isOptional?: boolean;
  isLong?: boolean;
  max: number;
}

export interface ChoiceList {
  /** The table it is in, also its address. */
  table: string;
  title: string;
  /** "Add a unit" */
  one: string;
  /** Where people meet it. */
  note: string;
  columns: ListColumn[];
  /** What is counted beside each one: "18 medicines". */
  usedBy: { one: string; many: string };
}

const name: ListColumn = { key: "name", label: "Name", max: 80 };
const description: ListColumn = { key: "description", label: "Description", isOptional: true, isLong: true, max: 200 };
const medicines = { one: "medicine", many: "medicines" };
const facilities = { one: "facility", many: "facilities" };
const requests = { one: "RxRFQ", many: "RxRFQs" };

export const LISTS: ChoiceList[] = [
  { table: "regions", title: "Regions", one: "a region", note: "Where a facility is, and who can see a request.", columns: [name], usedBy: facilities },
  {
    table: "units_of_measurement",
    title: "Units",
    one: "a unit",
    note: "What people choose when they ask for or offer a medicine.",
    columns: [name, { key: "abbreviation", label: "Short", isOptional: true, max: 12 }],
    usedBy: medicines,
  },
  { table: "medication_categories", title: "Medicine groups", one: "a group", note: "How the formulary is sorted.", columns: [name, description], usedBy: medicines },
  { table: "rxrfq_categories", title: "RxRFQ categories", one: "a category", note: "What an RxRFQ is about.", columns: [name, description], usedBy: requests },
  { table: "job_categories", title: "Job categories", one: "a category", note: "What kind of work it is.", columns: [name, description], usedBy: { one: "job", many: "jobs" } },
  { table: "facility_types", title: "Facility types", one: "a type", note: "What a facility is.", columns: [name, description], usedBy: facilities },
  { table: "insurance_providers", title: "Insurance", one: "an insurer", note: "What a facility accepts.", columns: [name, description], usedBy: facilities },
  {
    table: "currencies",
    title: "Currencies",
    one: "a currency",
    note: "What prices are in.",
    columns: [{ key: "code", label: "Code", max: 3 }, name, { key: "symbol", label: "Sign", isOptional: true, max: 5 }],
    usedBy: requests,
  },
  {
    table: "incoterms",
    title: "Delivery terms",
    one: "a term",
    note: "Who pays for the transport of an RxRFQ, and who is responsible.",
    columns: [{ key: "code", label: "Code", max: 10 }, { key: "label", label: "Name", max: 80 }, description],
    usedBy: requests,
  },
];

export const listNamed = (table: string | undefined) => LISTS.find((list) => list.table === table);

/** A row as it is typed. What is empty is saved as nothing. */
export type ListItem = { id: string } & Record<string, string>;

export const toItem = ({ columns }: ChoiceList, row: Record<string, string | null>): ListItem => ({
  id: row.id ?? "",
  ...Object.fromEntries(columns.map(({ key }) => [key, row[key] ?? ""])),
});

export const toRow = ({ columns }: ChoiceList, item: ListItem) => Object.fromEntries(columns.map(({ key }) => [key, item[key]?.trim() || null]));

/** What is wrong with it, by column. Two with the same name can't be told apart. */
export function itemErrors(list: ChoiceList, item: ListItem, others: ListItem[]): Record<string, string> {
  const [first] = list.columns;
  const errors: Record<string, string> = {};
  for (const { key, label, isOptional } of list.columns) {
    if (!isOptional && !item[key]?.trim()) errors[key] = `Type the ${label.toLowerCase()}.`;
  }
  const same = (one: ListItem) => one.id !== item.id && one[first.key].trim().toLowerCase() === item[first.key]?.trim().toLowerCase();
  if (!errors[first.key] && others.some(same)) errors[first.key] = "This one is in the list already.";
  return errors;
}
