import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { View } from "react-native";
import type { Media } from "@/features/media/media";
import type { StoreFile } from "@/features/media/pick-media";
import { guessContentType } from "@/lib/app-image-storage";
import { toAppError } from "@/lib/app-error";
import { readLocalFileBytes } from "@/lib/read-local-file";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";
import { Icon } from "@/shared/ui/icon";
import { newId } from "@/shared/utils/new-id";

// Only people in a chat can open its files, so a message holds the file's place,
// "chat-media/{chat}/{sender}/{file}", and not an address. Whoever may see it is given an
// address for an hour. What the previous app sent has a public address, and is shown as it is.
const BUCKET = "chat-media";
const HOUR = 3600;
const FRESH_MS = 45 * 60_000;

const placeOf = (url: string): string | null => (url.startsWith(`${BUCKET}/`) ? url.slice(BUCKET.length + 1) : null);

export const storeInChat =
  (chatId: string, userId: string): StoreFile =>
  async (uri, fileName) => {
    const ending = /\.([a-z0-9]{2,5})$/i.exec(fileName)?.[1].toLowerCase() ?? "jpg";
    const place = `${chatId}/${userId}/${newId()}.${ending}`;
    try {
      const contentType = guessContentType(fileName);
      const file = await readLocalFileBytes(uri);
      await run("send file", supabase.storage.from(BUCKET).upload(place, file, { contentType }));
      return { ok: true, url: `${BUCKET}/${place}` };
    } catch (error) {
      return { ok: false, error: toAppError(error).message };
    }
  };

interface ChatFileProps {
  media: Media;
  /** The grey box while it isn't there yet, or when it can't be opened. */
  className: string;
  children: (media: Media) => ReactNode;
}

/** A photo or video from a chat, once this person has an address to open it with. */
export function ChatFile({ media, className, children }: ChatFileProps) {
  const place = placeOf(media.url);
  const { data: url, isError } = useQuery({
    queryKey: ["chat-file", place],
    queryFn: async () => {
      const signed = await run<{ signedUrl: string }>("open file", supabase.storage.from(BUCKET).createSignedUrl(place ?? "", HOUR));
      return signed.signedUrl;
    },
    enabled: !!place,
    staleTime: FRESH_MS,
    refetchInterval: FRESH_MS,
  });
  if (!place) return children(media);
  if (url) return children({ ...media, url });
  return (
    <View
      accessible
      aria-label={isError ? "This can't be opened" : "Loading"}
      className={`items-center justify-center bg-sunken ${className}`}
    >
      {isError ? <Icon name="image-off-outline" size={24} tone="faint" /> : null}
    </View>
  );
}
