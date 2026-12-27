import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { StoreFile } from "@/features/media/pick-media";
import type { KycDocumentType } from "@/features/profile/types/profile.types";
import { AppError, toAppError } from "@/lib/app-error";
import { addRow } from "@/lib/change-rows";
import { removePrivate, storePrivate, type Owner } from "@/lib/private-files";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { newId } from "@/shared/utils/new-id";

export const KYC_BUCKET = "kyc-documents";

export interface KycPhoto {
  id: string;
  type: KycDocumentType;
  place: string | null;
  addedAt: string;
}

const NAMES: Record<KycDocumentType, string> = {
  "Government ID": "Government ID",
  "Pharmacist License": "Pharmacist licence",
  "Business Registration": "Business registration",
  "Facility Permit": "Facility permit",
  Other: "Other",
};
export const documentName = (type: KycDocumentType): string => NAMES[type] ?? type;

export const DOCUMENT_TYPES: Record<Owner["type"], KycDocumentType[]> = {
  user: ["Government ID", "Pharmacist License", "Other"],
  facility: ["Facility Permit", "Business Registration", "Other"],
  organization: ["Business Registration", "Other"],
};

const keyOf = ({ type, id }: Owner) => ["kyc-documents", type, id];

export function useDocuments(owner: Owner, enabled = true) {
  return useQuery({
    queryKey: keyOf(owner),
    queryFn: async ({ signal }): Promise<KycPhoto[]> => {
      const rows = await run<{ id: string; document_type: KycDocumentType; image_uri: string | null; uploaded_at: string }[]>(
        "documents",
        supabase
          .from("kyc_documents")
          .select("id, document_type, image_uri, uploaded_at")
          .eq("entity_type", owner.type)
          .eq("entity_id", owner.id)
          .order("uploaded_at")
          .abortSignal(signal),
      );
      return rows.map((row) => ({ id: row.id, type: row.document_type, place: row.image_uri, addedAt: row.uploaded_at }));
    },
    enabled,
  });
}

/** Stores the photo and puts it with the others. */
export const addDocument =
  (client: QueryClient, owner: Owner, type: KycDocumentType): StoreFile =>
  async (uri, fileName) => {
    try {
      const place = await storePrivate(KYC_BUCKET, owner, uri, fileName);
      await addRow("kyc_documents", "add document", {
        id: newId(),
        entity_type: owner.type,
        entity_id: owner.id,
        document_type: type,
        file_name: fileName,
        image_uri: place,
      });
      await client.invalidateQueries({ queryKey: keyOf(owner) });
      return { ok: true, url: place };
    } catch (error) {
      return { ok: false, error: toAppError(error).detail };
    }
  };

export async function removeDocument(client: QueryClient, owner: Owner, { id, place }: KycPhoto): Promise<void> {
  const gone = await run<{ id: string }[]>("remove document", supabase.from("kyc_documents").delete().eq("id", id).select("id"));
  if (!gone.length) throw new AppError("not-allowed", "remove document: no row removed");
  // Nobody can find the photo any more. One that stays behind does no harm.
  if (place) await removePrivate(KYC_BUCKET, place).catch(() => {});
  await client.invalidateQueries({ queryKey: keyOf(owner) });
}

const TABLES: Record<Owner["type"], string> = { user: "profiles", facility: "facilities", organization: "organizations" };

/** Hands them to the admins. Not when they have them already. */
export async function sendForChecking({ type, id }: Owner): Promise<void> {
  const rows = await run<{ id: string }[]>(
    "send for checking",
    supabase
      .from(TABLES[type])
      .update({ kyc_status: "pending", kyc_submitted_at: new Date().toISOString(), kyc_rejection_reason: null })
      .eq("id", id)
      .in("kyc_status", ["unverified", "rejected"])
      .select("id"),
  );
  if (!rows.length) throw new AppError("not-allowed", "send for checking: no row changed");
}
