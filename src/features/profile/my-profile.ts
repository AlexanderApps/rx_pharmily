import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { changeRow } from "@/lib/change-rows";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { toast } from "@/shared/hooks/use-toast";
import type { KycStatus } from "./types/profile.types";

/** What the person can fill in themselves. The first five are locked once an admin checks them. */
export interface ProfileFields {
  fullName: string;
  title: string;
  licenseNumber: string;
  role: string;
  phone: string;
  region: string;
  gender: string;
  location: string;
  bio: string;
}

export interface MyProfile extends ProfileFields {
  id: string;
  email: string;
  /** An admin sets it when they verify someone. */
  profession: string | null;
  isPhoneVerified: boolean;
  /** Only then a code can be sent to it. */
  isPhoneApproved: boolean;
  color: string | null;
  imageUrl: string | null;
  showEmail: boolean;
  showPhone: boolean;
  isSuperintendent: boolean;
  verification: KycStatus;
  sentAt: string | null;
  decidedAt: string | null;
  /** Why the documents were not accepted. */
  reason: string | null;
}

const COLUMN: Record<keyof ProfileFields, string> = {
  fullName: "full_name",
  title: "title",
  licenseNumber: "license_number",
  role: "role",
  phone: "phone",
  region: "region",
  gender: "gender",
  location: "location",
  bio: "bio",
};

interface Row {
  id: string;
  email: string;
  profession: string | null;
  phone_verified_at: string | null;
  phone_admin_approved: boolean | null;
  avatar_color: string | null;
  avatar_url: string | null;
  public_show_email: boolean;
  public_show_phone: boolean;
  is_available_as_superintendent: boolean | null;
  kyc_status: KycStatus;
  kyc_submitted_at: string | null;
  kyc_reviewed_at: string | null;
  kyc_rejection_reason: string | null;
}

const COLUMNS = [
  ...Object.values(COLUMN),
  "id, email, profession, phone_verified_at, phone_admin_approved, avatar_color, avatar_url",
  "public_show_email, public_show_phone, is_available_as_superintendent",
  "kyc_status, kyc_submitted_at, kyc_reviewed_at, kyc_rejection_reason",
].join(", ");

export function toMyProfile(row: Row & Record<string, unknown>): MyProfile {
  const fields = Object.fromEntries(
    Object.entries(COLUMN).map(([field, column]) => [field, (row[column] as string | null)?.trim() ?? ""]),
  ) as unknown as ProfileFields;
  return {
    ...fields,
    id: row.id,
    email: row.email,
    profession: row.profession,
    isPhoneVerified: !!row.phone_verified_at,
    isPhoneApproved: !!row.phone_admin_approved,
    color: row.avatar_color,
    imageUrl: row.avatar_url,
    showEmail: row.public_show_email,
    showPhone: row.public_show_phone,
    isSuperintendent: !!row.is_available_as_superintendent,
    verification: row.kyc_status,
    sentAt: row.kyc_submitted_at,
    decidedAt: row.kyc_reviewed_at,
    reason: row.kyc_rejection_reason,
  };
}

/** What an admin checked, for asking to change it. */
export const checkedValues = ({ fullName, title, profession, licenseNumber, role, phone }: MyProfile) => ({
  fullName,
  title,
  profession: profession ?? "",
  licenseNumber,
  role,
  phone,
});

/** Only what changed, by its column. An empty field becomes nothing at all. */
export const toColumns = (changes: Partial<ProfileFields>): Record<string, string | null> =>
  Object.fromEntries(
    Object.entries(changes).map(([field, value]) => [COLUMN[field as keyof ProfileFields], value.trim() || null]),
  );

const KEY = ["my-profile"];

export function useMyProfile() {
  const { id } = useMe();
  return useQuery({
    queryKey: [...KEY, id],
    queryFn: async ({ signal }) =>
      toMyProfile(
        await run(
          "my whole profile",
          supabase
            .rpc("my_profile")
            .select(COLUMNS)
            .abortSignal(signal)
            .single()
            .overrideTypes<Row & Record<string, unknown>, { merge: false }>(),
        ),
      ),
  });
}

/** Their name and picture also stand in the frame around every page. */
export function useRefreshMe() {
  const client = useQueryClient();
  return () =>
    Promise.all([client.invalidateQueries({ queryKey: KEY }), client.invalidateQueries({ queryKey: ["me"] })]);
}

const SWITCHES = {
  showEmail: "public_show_email",
  showPhone: "public_show_phone",
  isSuperintendent: "is_available_as_superintendent",
} as const;

/** Applies straight away, and goes back when it couldn't be saved. */
export function useProfileSwitch() {
  const { id } = useMe();
  const client = useQueryClient();
  const show = (name: keyof typeof SWITCHES, isOn: boolean) =>
    client.setQueryData<MyProfile>([...KEY, id], (before) => before && { ...before, [name]: isOn });
  return async (name: keyof typeof SWITCHES, isOn: boolean) => {
    await client.cancelQueries({ queryKey: [...KEY, id] });
    show(name, isOn);
    try {
      await changeRow("profiles", "profile switch", id, { [SWITCHES[name]]: isOn });
    } catch (error) {
      show(name, !isOn);
      toast.error(`Not changed. ${toAppError(error).message}`);
    }
  };
}
