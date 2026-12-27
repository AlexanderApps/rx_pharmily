import { newPlace, placeChecks, placeErrors, toCreationRow } from "./new/draft";
import { toCreation, toMyPlaces } from "./my-places";
import { toJoinRequest, toPeople } from "./people";
import { placeWords, typeWords } from "./place";

const place = (id: string, name: string, more: object = {}) => ({
  id,
  name,
  logo_url: null,
  kyc_status: "verified",
  deleted_at: null,
  ...more,
});

test("my places by name, with what waits for each, and none that is deleted", () => {
  const rows = [
    { id: "m1", role: "Owner", place: place("b", "Ridgeview") },
    { id: "m2", role: "Member", place: place("a", "Aburi", { kyc_status: "pending" }) },
    { id: "m3", role: "Owner", place: place("c", "Gone", { deleted_at: "2026-01-01" }) },
    { id: "m4", role: "Owner", place: null },
  ];
  expect(toMyPlaces("facility", rows, ["b", "b", "x"])).toMatchObject([
    { id: "a", runsIt: false, isVerified: false, waiting: 0, membershipId: "m2" },
    { id: "b", runsIt: true, isVerified: true, waiting: 2, membershipId: "m1" },
  ]);
});

test("a new one that wasn't approved says why", () => {
  const row = { id: "r", name: "Aburi Chemists", status: "rejected", review_comment: "It is here already", created_at: "2026-12-24" };
  expect(toCreation("facility", row)).toMatchObject({ isRefused: true, placeId: null, reason: "It is here already" });
});

test("whoever runs it comes first, and the ERP last", () => {
  const person = (id: string, role: string, joined_at: string, is_connector = false) => ({
    id,
    user_id: id,
    role,
    joined_at,
    person: { full_name: id, profession: null, avatar_color: null, avatar_url: null, kyc_status: "verified", is_connector },
  });
  const rows = [person("erp", "Member", "2024-01", true), person("late", "Member", "2026-01"), person("early", "Member", "2025-01"), person("boss", "Owner", "2026-06")];
  expect(toPeople(rows).map((one) => one.name)).toEqual(["boss", "early", "late", "erp"]);
});

test("a facility that asks to join shows itself, and who asked", () => {
  const row = {
    id: "r",
    requested_by: "p",
    created_at: "2026-12-26",
    person: { full_name: "Samuel Darko", profession: "Pharmacist", avatar_color: null, avatar_url: null, kyc_status: "pending" },
    facility: { name: "Nsawam Pharmacy", logo_url: null, kyc_status: "verified" },
  };
  expect(toJoinRequest("organization_facility", row)).toMatchObject({ name: "Nsawam Pharmacy", person: "Samuel Darko", isVerified: true });
  expect(toJoinRequest("organization_member", row)).toMatchObject({ name: "Samuel Darko", isVerified: false });
});

test("what it is and where, in words", () => {
  expect(typeWords(["Retail Pharmacy", "Clinic"])).toBe("Retail pharmacy, clinic");
  expect(typeWords([])).toBe("");
  expect(placeWords({ types: ["Hospital"], region: null })).toBe("Hospital");
});

const facility = { ...newPlace("facility"), name: " Aburi Chemists ", types: ["Clinic"], region: "Eastern", location: "EA-1", address: "4 Station Road" };

test("a new facility needs an address, and an organization doesn't", () => {
  expect(Object.keys(placeErrors(newPlace("facility")))).toEqual(["name", "types", "region", "location", "address"]);
  expect(Object.keys(placeErrors(newPlace("organization")))).toEqual(["name", "type", "region"]);
  expect(placeErrors(facility)).toEqual({});
  expect(placeErrors({ ...facility, phone: "12", email: "x" })).toHaveProperty("phone");
  expect(placeChecks(facility).map(({ state }) => state)).toEqual(["done", "done", "missing"]);
});

test("each kind goes to its own columns", () => {
  expect(toCreationRow({ ...facility, phone: "024 412 3456" }, "id", "me")).toMatchObject({
    name: "Aburi Chemists",
    type: ["Clinic"],
    location: "EA-1",
    phone: "+233244123456",
    email: null,
  });
  const organization = toCreationRow({ ...newPlace("organization"), name: "EPN", type: "Other", region: "Eastern", location: "EA-1" }, "id", "me");
  expect(organization).toMatchObject({ type: "Other", headquarters_location: "EA-1" });
  expect(organization).not.toHaveProperty("location");
});
