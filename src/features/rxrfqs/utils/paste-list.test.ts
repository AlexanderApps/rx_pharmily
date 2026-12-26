import type { Medicine } from "@/features/catalog/api";
import { mainWord, matchMedicine, readLine, readList } from "./paste-list";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

describe("readLine", () => {
  it.each<[string, string, number | null, string]>([
    ["Amoxicillin 500 mg caps\t120\tBox of 100", "Amoxicillin 500 mg caps", 120, "Box of 100"],
    ["1\tAmoxicillin 500 mg caps\tBox\t1,200", "Amoxicillin 500 mg caps", 1200, "Box"],
    ["Amoxicillin 500 mg caps\t120 boxes", "Amoxicillin 500 mg caps", 120, "Boxes"],
    ["Amoxicillin 500 mg caps 120 box of 100", "Amoxicillin 500 mg caps", 120, "Box of 100"],
    ["Amoxicillin 500 mg caps - 120 boxes", "Amoxicillin 500 mg caps", 120, "Boxes"],
    ["Amoxicillin 500 mg caps x 120", "Amoxicillin 500 mg caps", 120, ""],
    ["Amoxicillin 500 mg caps, 120", "Amoxicillin 500 mg caps", 120, ""],
    ["Amoxicillin 500 mg caps 120", "Amoxicillin 500 mg caps", 120, ""],
    ["120 x Amoxicillin 500 mg caps", "Amoxicillin 500 mg caps", 120, ""],
    ["20 boxes of Amoxicillin 500 mg", "Amoxicillin 500 mg", 20, "Boxes"],
    ["2. Artesunate 60 mg injection 50 vials", "Artesunate 60 mg injection", 50, "Vials"],
    ["- Rapid malaria test kits", "Rapid malaria test kits", null, ""],
    // These numbers are strengths, not quantities.
    ["Paracetamol 500", "Paracetamol 500", null, ""],
    ["Amoxicillin 500 mg", "Amoxicillin 500 mg", null, ""],
    ["Amoxicillin/clavulanate 625mg", "Amoxicillin/clavulanate 625mg", null, ""],
  ])("%s", (raw, name, quantity, unit) => {
    expect(readLine(raw)).toMatchObject({ name, quantity, unit });
  });

  it("skips lines without a name", () => {
    expect(readList("\n  \n12\nQty\nAspirin 75 mg tabs 30\nItem\tQuantity\tUnit\n--")).toHaveLength(1);
  });
});

const medicine = (name: string): Medicine => ({ value: name, label: name, unit: "" });
const CATALOG = [
  "Amoxicillin 250 mg caps",
  "Amoxicillin 500 mg caps",
  "Amoxicillin 500 mg dispersible tabs",
  "Amoxicillin/clavulanate 625 mg tabs",
  "Artesunate 60 mg injection",
].map(medicine);

describe("matchMedicine", () => {
  it.each([
    ["amoxicillin 500mg capsules", "Amoxicillin 500 mg caps"],
    ["AMOXICILLIN 250 MG CAP", "Amoxicillin 250 mg caps"],
    ["amoxicillin clavulanate 625mg", "Amoxicillin/clavulanate 625 mg tabs"],
    ["Artesunate 60mg vial", "Artesunate 60 mg injection"],
  ])("%s is %s", (typed, name) => expect(matchMedicine(typed, CATALOG)?.label).toBe(name));

  it.each(["Amoxicillin 500 mg", "Amoxicillin 1000 mg caps", "Amoxicillin", "Artesunate", "Artesunate 120 mg injection", "Aspirin", ""])(
    "asks about %p",
    (typed) => expect(matchMedicine(typed, CATALOG)).toBeNull(),
  );
});

it("looks a medicine up by its first real word", () => {
  expect(mainWord("500 mg Amoxicillin caps")).toBe("amoxicillin");
  expect(mainWord("12")).toBe("");
});
