import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { usePrivateFile, type PrivateBucket } from "@/lib/private-files";
import { Icon } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";

interface DocumentRowProps {
  bucket: PrivateBucket;
  /** Where the photo is stored. */
  place: string | null;
  title: string;
  note: string;
  onRemove?: () => unknown;
}

/** A photo of a paper. Pressing it shows the whole photo. */
export function DocumentRow({ bucket, place, title, note, onRemove }: DocumentRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View className="flex-row items-center gap-1 border-b border-line py-1.5">
      <Pressable
        role="button"
        aria-label={`${title}, ${note}. See the photo`}
        disabled={!place}
        onPress={() => setIsOpen(true)}
        className="min-h-12 min-w-0 flex-1 flex-row items-center gap-3 rounded-lg active:opacity-70"
      >
        <View className="h-10 w-10 items-center justify-center rounded-[10px] bg-sunken">
          <Icon name="file-image-outline" size={22} />
        </View>
        <View className="min-w-0 flex-1">
          <Text kind="strong" numberOfLines={1}>
            {title}
          </Text>
          <Text kind="help" tone="faint" numberOfLines={1}>
            {note}
          </Text>
        </View>
      </Pressable>
      {onRemove ? <IconButton icon="close" label={`Remove ${title}, ${note}`} onPress={onRemove} /> : null}
      <Sheet title={title} note={note} isOpen={isOpen} onClose={() => setIsOpen(false)} isWide>
        {isOpen ? <PrivatePhoto bucket={bucket} place={place} title={title} /> : null}
      </Sheet>
    </View>
  );
}

/** The whole photo, for a sheet of its own. */
export function PrivatePhoto({ bucket, place, title }: Pick<DocumentRowProps, "bucket" | "place" | "title">) {
  const { data: url, isError } = usePrivateFile(bucket, place);
  return (
    <View className="px-5 pt-1">
      <View className="h-[420px] items-center justify-center rounded-xl bg-sunken">
        {url ? (
          <Image source={url} style={{ width: "100%", height: 420 }} contentFit="contain" alt={title} />
        ) : isError ? (
          <Text tone="quiet">The photo didn&apos;t open.</Text>
        ) : null}
      </View>
    </View>
  );
}
