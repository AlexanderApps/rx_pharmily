import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { PrivatePhoto } from "@/features/media/document-row";
import { usePrivateFile } from "@/lib/private-files";
import { Icon } from "@/shared/ui/icon";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";

const BUCKET = "rxlink-images";

interface Photo {
  id: string;
  place: string;
}

interface RequestPhotosProps {
  photos: Photo[];
  title: string;
  /** Who can open them, or what they are for. */
  note: string;
}

/** The photos of a request. Pressing one shows it whole. */
export function RequestPhotos({ photos, title, note }: RequestPhotosProps) {
  const [open, setOpen] = useState<number | null>(null);
  // It stays while the sheet slides away.
  const [last, setLast] = useState(0);
  if (!photos.length) return null;
  const nameOf = (index: number) => `Photo ${index + 1} of ${photos.length}`;
  return (
    <View className="gap-2">
      <Text kind="strong" role="heading" aria-level={3}>
        {title}
      </Text>
      <View className="flex-row flex-wrap gap-2 web:md:grid web:md:grid-cols-[repeat(auto-fill,minmax(84px,1fr))]">
        {photos.map((photo, index) => (
          <Pressable
            key={photo.id}
            role="button"
            aria-label={`See the whole photo. ${nameOf(index)}`}
            onPress={() => {
              setOpen(index);
              setLast(index);
            }}
            className="overflow-hidden rounded-[14px] bg-sunken active:opacity-80 web:md:rounded-[10px]"
          >
            <Thumb place={photo.place} />
          </Pressable>
        ))}
      </View>
      <Text kind="help" tone="faint">
        {note}
      </Text>
      <Sheet title={nameOf(last)} isOpen={open !== null} onClose={() => setOpen(null)} isWide>
        {open === null ? null : <PrivatePhoto bucket={BUCKET} place={photos[open]?.place ?? null} title={nameOf(open)} />}
      </Sheet>
    </View>
  );
}

function Thumb({ place }: { place: string }) {
  const { data: url, isError } = usePrivateFile(BUCKET, place);
  return (
    <View className="h-[92px] w-[92px] items-center justify-center web:md:h-[104px] web:md:w-full">
      {url ? (
        <Image source={url} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={120} />
      ) : isError ? (
        <Icon name="image-off-outline" size={24} tone="faint" />
      ) : null}
    </View>
  );
}
