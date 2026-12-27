import type { ListItem } from "./lists/lists";
import { groupAnswers } from "./answers/api";
import { toContentItem, toReply } from "./content/api";
import { isQuiet } from "./erp/api";
import { draftFromName, choicesOf, medicineErrors, NO_MEDICINE, toRow } from "./formulary/medicine";
import { itemErrors, listNamed, LISTS, toItem, toRow as toListRow } from "./lists/lists";
import { restrictionOf, toHistory, type ActionRow } from "./people/api";
import { ACTIONS, isGiven, isRoleRight, RIGHT_GROUPS, unknownRights } from "./roles/rights";
import { daysError, toAdminSettings, versionError, versionToSave } from "./settings/settings";

describe("medicines", () => {
  it("fills in what a name says already", () => {
    expect(draftFromName("Azithromycin 250 mg tablets", "Antibiotics", null)).toMatchObject({
      name: "Azithromycin 250 mg tablets",
      ingredient: "Azithromycin",
      strength: "250 mg",
      form: "Tablet",
      group: "Antibiotics",
      unit: "",
    });
    expect(draftFromName("Oral rehydration salts", null, "Pack")).toMatchObject({ ingredient: "", strength: "", form: "", unit: "Pack" });
  });

  it("keeps a value that isn't in the list, and finds one in other capitals", () => {
    expect(choicesOf(["Tablet", "Syrup"], "tablet").value).toBe("Tablet");
    expect(choicesOf(["Tablet"], "Patch").options.map(({ label }) => label)).toEqual(["None", "Patch", "Tablet"]);
    expect(choicesOf(["Tablet"], "")).toEqual({ options: [{ value: "Tablet", label: "Tablet" }], value: null });
  });

  it("saves nothing for what is empty", () => {
    expect(toRow({ ...NO_MEDICINE, name: " Zinc ", pack: "10", atc: "a12cb01" })).toEqual({
      name: "Zinc",
      generic_name: null,
      strength: null,
      dosage_form: null,
      category: null,
      default_unit: null,
      pack_size: 10,
      atc_code: "A12CB01",
    });
    expect(medicineErrors({ ...NO_MEDICINE, pack: "2.5" })).toEqual({ name: expect.any(String), pack: expect.any(String) });
    expect(medicineErrors({ ...NO_MEDICINE, name: "Zinc" })).toEqual({});
  });
});

describe("accounts", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");

  it("doesn't count a suspension that is over", () => {
    const row = { is_banned: false, is_suspended: true, suspended_until: "2026-12-28T00:00:00Z" };
    expect(restrictionOf(row, now)).toBe("suspended");
    expect(restrictionOf({ ...row, suspended_until: "2026-12-27T11:00:00Z" }, now)).toBe("none");
    expect(restrictionOf({ is_banned: true, is_suspended: false, suspended_until: null }, now)).toBe("banned");
  });

  it("tells the history, the latest first", () => {
    const action: ActionRow = {
      id: "1",
      action_type: "suspended",
      reason: "Spam",
      expires_at: "2026-08-17T10:00:00Z",
      created_at: "2026-08-14T10:00:00Z",
      performer: { full_name: "Efua Owusu" },
    };
    expect(toHistory([action], { at: "2026-03-12T10:00:00Z", by: null }, "2026-03-04T10:00:00Z", "user").map(({ title, note }) => [title, note])).toEqual([
      ["Suspended for 3 days", "Spam · by Efua Owusu"],
      ["Verified", ""],
      ["Joined", ""],
    ]);
  });
});

describe("rights", () => {
  it("has one place for each permission", () => {
    const keys = RIGHT_GROUPS.flatMap(({ rights }) => rights.map(({ key }) => key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(ACTIONS.some(({ key }) => key.endsWith(".view") || key === "home_feed")).toBe(false);
    expect(unknownRights([{ key: "ads.create", description: "" }, { key: "lab.order", description: "Order a test" }])).toEqual([{ key: "lab.order", label: "Order a test" }]);
  });

  it("is on when any of the roles gives it", () => {
    const granted = { public: new Set(["help.view"]), pss: new Set(["jobs.apply"]) };
    expect(isGiven(granted, ["public", "pss"], "jobs.apply")).toBe(true);
    expect(isGiven(granted, ["public", "auditor"], "jobs.apply")).toBe(false);
  });

  it("needs the page as well as the permission", () => {
    const sees = { key: "jobs.view", label: "", feature: "Jobs" };
    expect(isRoleRight({ pss: new Set(["jobs.view"]) }, {}, "pss", sees)).toBe(false);
    expect(isRoleRight({ pss: new Set(["jobs.view"]) }, { pss: new Set(["Jobs"]) }, "pss", sees)).toBe(true);
    expect(isRoleRight({}, { pss: new Set(["home_feed"]) }, "pss", { key: "home_feed", label: "", feature: "home_feed", hasNoPermission: true })).toBe(true);
  });
});

describe("posts and listings", () => {
  const person = { id: "u1", full_name: "Yaw Darko" };

  it("says what others see of a post", () => {
    const post = { id: "1", created_at: "2026-12-26", text: "Lose 10 kg in a week. Call us.", status: "active", deleted_at: null, comment_count: 1, person };
    expect(toContentItem("post", post)).toMatchObject({ title: "Lose 10 kg in a week", note: "1 comment", shown: "shown", from: "Yaw Darko" });
    expect(toContentItem("post", { ...post, status: "suspended" }).shown).toBe("hidden");
    expect(toContentItem("post", { ...post, status: "suspended", deleted_at: "2026-12-27" }).shown).toBe("removed");
    expect(toContentItem("post", { ...post, text: "", poll: { question: "Which wholesaler?" } }).title).toBe("Which wholesaler?");
  });

  it("names a listing after what it is about", () => {
    const row = { id: "2", created_at: "2026-12-26", code: "DON-1", items: [{ product: "ORS" }, { product: "Zinc" }], is_removed: true, removed_reason: "Expired", from: { name: "Volta" }, person };
    expect(toContentItem("donation", row)).toMatchObject({ title: "ORS and 1 more", note: "DON-1", shown: "removed", reason: "Expired", from: "Volta" });
    expect(toContentItem("job", { id: "3", created_at: "", title: "Locum", location: "Accra", company_name: "Lakeside", person })).toMatchObject({ from: "Lakeside", note: "Accra" });
  });
});

describe("lists", () => {
  const units = listNamed("units_of_measurement")!;
  const box: ListItem = toItem(units, { id: "1", name: "Box", abbreviation: null });

  it("has its own columns for each list", () => {
    expect(LISTS).toHaveLength(9);
    expect(toListRow(units, { id: "1", name: " Vial ", abbreviation: "" })).toEqual({ name: "Vial", abbreviation: null });
  });

  it("doesn't take the same name twice", () => {
    expect(itemErrors(units, { id: "2", name: "box ", abbreviation: "" }, [box])).toEqual({ name: "This one is in the list already." });
    expect(itemErrors(units, box, [box])).toEqual({});
    expect(itemErrors(units, { id: "2", name: " ", abbreviation: "" }, [box])).toEqual({ name: "Type the name." });
  });
});

it("puts questions under their group", () => {
  const item = (id: string, category: string) => ({ id, category, question: id, answer: "" });
  expect(groupAnswers([item("a", "Account"), item("b", "RxAds"), item("c", "Account")]).map(({ title, items }) => [title, items.length])).toEqual([
    ["Account", 2],
    ["RxAds", 1],
  ]);
});

it("notices when prices stop coming in", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  expect(isQuiet("2026-12-27T10:00:00Z", now)).toBe(false);
  expect(isQuiet("2026-12-23T10:00:00Z", now)).toBe(true);
  expect(isQuiet(null, now)).toBe(false);
});

describe("app settings", () => {
  it("falls back to what the database starts with", () => {
    expect(toAdminSettings({})).toEqual({ hasTitles: false, hasStars: true, days: 30, oldest: "" });
    expect(toAdminSettings({ minimum_app_version: "0.0.0", mediscope_default_deadline_days: 14 })).toMatchObject({ days: 14, oldest: "" });
  });

  it("never shuts out whoever sets it", () => {
    expect(versionError("2.1.0", "2.0.0")).toContain("You are on 2.0.0");
    expect(versionError("2.0.0", "2.0.0")).toBeNull();
    expect(versionError("two", "2.0.0")).toBe("Type it like 1.1.0.");
    expect(versionError(" ", "2.0.0")).toBeNull();
    expect(versionToSave(" ")).toBe("0.0.0");
  });

  it("takes whole days only", () => {
    expect(daysError("30")).toBeNull();
    expect(daysError("0")).not.toBeNull();
    expect(daysError("2.5")).not.toBeNull();
  });
});

describe("a quote, answer, claim or application under a listing", () => {
  const row = { id: "1", person: { full_name: "Esi Mensah" }, from: { name: "Aburi Pharmacy" } };

  it("says who sent it, the price and what they wrote", () => {
    expect(toReply({ ...row, amount: "1200.5", currency: "GHS", text: " In stock " }, {})).toMatchObject({
      name: "Aburi Pharmacy",
      text: "GHS 1,200.50. In stock",
      shown: "shown",
    });
    expect(toReply({ ...row, from: null, text: null }, {})).toMatchObject({ name: "Esi Mensah", text: "" });
  });

  it("knows the ones taken down and the ones chosen", () => {
    expect(toReply({ ...row, is_removed: true }, {}).shown).toBe("removed");
    expect(toReply({ ...row, status: "accepted" }, { chosen: "accepted" }).isChosen).toBe(true);
    expect(toReply({ ...row, status: "submitted" }, { chosen: "accepted" }).isChosen).toBe(false);
    expect(toReply(row, {}, "1").isChosen).toBe(true);
    expect(toReply(row, {}).isChosen).toBe(false);
  });
});
