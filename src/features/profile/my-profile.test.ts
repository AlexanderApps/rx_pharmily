import { toColumns, toMyProfile } from "./my-profile";
import { professionName, verifiedName } from "./words";

const row = {
  id: "me",
  email: "ama@example.com",
  full_name: " Ama Boateng ",
  title: null,
  license_number: "PA 00000",
  role: "Facility Admin",
  phone: null,
  region: "Eastern",
  gender: null,
  location: null,
  bio: null,
  profession: "Pharmacist",
  phone_verified_at: null,
  phone_admin_approved: null,
  avatar_color: null,
  avatar_url: null,
  public_show_email: false,
  public_show_phone: true,
  is_available_as_superintendent: null,
  kyc_status: "rejected" as const,
  kyc_submitted_at: null,
  kyc_reviewed_at: null,
  kyc_rejection_reason: "Not readable",
};

test("empty columns are empty fields, and spaces around a name don't count as a change", () => {
  expect(toMyProfile(row)).toMatchObject({ fullName: "Ama Boateng", title: "", phone: "", showPhone: true, reason: "Not readable" });
});

test("only what changed is saved, and a cleared field becomes nothing", () => {
  expect(toColumns({ licenseNumber: " PA 1 ", bio: "" })).toEqual({ license_number: "PA 1", bio: null });
  expect(toColumns({})).toEqual({});
});

test("what someone is, in words", () => {
  expect(verifiedName("MCA")).toBe("Verified medicine counter assistant");
  expect(verifiedName("Other")).toBe("Verified");
  expect(verifiedName(null)).toBe("Verified");
  expect(professionName("Technician")).toBe("Pharmacy technician");
});
