import { useQuery } from "@tanstack/react-query";
import { guessContentType } from "@/lib/app-image-storage";
import { readLocalFileBytes } from "@/lib/read-local-file";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { newId } from "@/shared/utils/new-id";

// Only the people it is about, and the admins, can open these. A row holds the file's place,
// and whoever may see it is given an address for five minutes. The database reads the owner
// from the place, "{user, facility or organization}/{id}/{file}", so it has to stay like that.
// For a change of owner the place starts with the request, and for RxLink with the person.
export type PrivateBucket = "kyc-documents" | "profile-update-documents" | "ownership-transfer-documents" | "rxlink-images";

export interface Owner {
  type: "user" | "facility" | "organization";
  id: string;
}

/** A place that no other file has. */
export function newPlaceIn(folder: string, fileName: string): string {
  const ending = /\.([a-z0-9]{2,5})$/i.exec(fileName)?.[1].toLowerCase() ?? "jpg";
  return `${folder}/${newId()}.${ending}`;
}

export async function storeAt(bucket: PrivateBucket, place: string, uri: string): Promise<void> {
  const file = await readLocalFileBytes(uri);
  await run("store document", supabase.storage.from(bucket).upload(place, file, { contentType: guessContentType(place) }));
}

/** Stores a photo and gives its place. */
export async function storePrivate(bucket: PrivateBucket, { type, id }: Owner, uri: string, fileName: string): Promise<string> {
  const place = newPlaceIn(`${type}/${id}`, fileName);
  await storeAt(bucket, place, uri);
  return place;
}

export const removePrivate = (bucket: PrivateBucket, place: string) =>
  run("remove document", supabase.storage.from(bucket).remove([place]));

export function usePrivateFile(bucket: PrivateBucket, place: string | null) {
  return useQuery({
    queryKey: ["private-file", bucket, place],
    queryFn: async () => {
      const signed = await run<{ signedUrl: string }>("open document", supabase.storage.from(bucket).createSignedUrl(place ?? "", 300));
      return signed.signedUrl;
    },
    enabled: !!place,
    staleTime: 4 * 60_000,
    gcTime: 4 * 60_000,
  });
}
