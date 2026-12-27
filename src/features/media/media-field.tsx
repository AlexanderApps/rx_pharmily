import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useId, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { AppError, toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { useTheme } from "@/shared/theme/use-theme";
import { Field } from "@/shared/ui/field";
import { Icon, type IconName } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { newId } from "@/shared/utils/new-id";
import { MOST_BYTES, MOST_PHOTOS, type Media, type MediaType } from "./media";

/** Stores a file and gives its address. Each section has its own place for them. */
export type StoreFile = (uri: string, fileName: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>;

interface MediaFieldProps {
  value: Media[];
  store: StoreFile;
  help: string;
  /** Uploading takes a while, so this is given what to do with the newest list. */
  onChange: (change: (before: Media[]) => Media[]) => void;
}

async function toStored(asset: ImagePicker.ImagePickerAsset, type: MediaType, store: StoreFile): Promise<Media> {
  const fileName = asset.fileName ?? (type === "video" ? "video.mp4" : "photo.jpg");
  const result = await store(asset.uri, fileName);
  if (!result.ok) throw new AppError("other", result.error);
  return {
    id: newId(),
    type,
    url: result.url,
    sizeBytes: asset.fileSize ?? 0,
    width: asset.width || null,
    height: asset.height || null,
    durationMs: asset.duration ? Math.round(asset.duration) : null,
  };
}

/** Up to six photos, or one video. They are stored as soon as they are chosen. */
export function MediaField({ value, store, help, onChange }: MediaFieldProps) {
  const messageId = useId();
  const { colors } = useTheme();
  const [uploading, setUploading] = useState<MediaType | null>(null);

  const choose = async (type: MediaType) => {
    const isPhotos = type === "image";
    const room = isPhotos ? MOST_PHOTOS - value.length : 1;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: isPhotos ? ["images"] : ["videos"],
      allowsMultipleSelection: isPhotos && room > 1,
      selectionLimit: room,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;
    // A browser doesn't keep to the limit.
    const chosen = result.assets.slice(0, room);
    const small = chosen.filter((asset) => (asset.fileSize ?? 0) <= MOST_BYTES);
    if (small.length < chosen.length) toast.error("Not added. Each one can be up to 20 MB.");
    if (!small.length) return;
    setUploading(type);
    try {
      for (const asset of small) {
        const media = await toStored(asset, type, store);
        onChange((before) => [...before, media]);
      }
    } catch (error) {
      toast.error(`Not added. ${toAppError(error).message}`);
    } finally {
      setUploading(null);
    }
  };

  const hasVideo = value.some((one) => one.type === "video");
  return (
    <Field
      label="Photos or a video"
      isOptional
      help={help}
      messageId={messageId}
    >
      <View className="flex-row flex-wrap gap-2.5">
        {value.map((one, index) => (
          <View key={one.id} className="h-24 w-24">
            <View className="h-24 w-24 items-center justify-center overflow-hidden rounded-xl bg-sunken">
              {one.type === "image" ? (
                <Image source={one.url} style={{ width: 96, height: 96 }} contentFit="cover" alt={`Photo ${index + 1}`} />
              ) : (
                <Icon name="play-circle-outline" size={32} />
              )}
            </View>
            <Pressable
              role="button"
              aria-label={one.type === "video" ? "Remove the video" : `Remove photo ${index + 1}`}
              onPress={() => onChange((before) => before.filter(({ id }) => id !== one.id))}
              hitSlop={8}
              className="absolute right-1 top-1 h-7 w-7 items-center justify-center rounded-full bg-page shadow-pop hover:bg-sunken active:bg-press"
            >
              <Icon name="close" size={16} tone="text" />
            </Pressable>
          </View>
        ))}
        {uploading ? (
          <View className="h-24 w-24 items-center justify-center rounded-xl bg-sunken" accessible aria-label="Adding">
            <ActivityIndicator color={colors.quiet} />
          </View>
        ) : (
          <>
            {!hasVideo && value.length < MOST_PHOTOS ? (
              <AddTile label={value.length ? "Add" : "Add photos"} icon="camera-plus-outline" onPress={() => choose("image")} />
            ) : null}
            {value.length ? null : <AddTile label="Add a video" icon="video-plus-outline" onPress={() => choose("video")} />}
          </>
        )}
      </View>
    </Field>
  );
}

function AddTile({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      className="h-24 w-24 items-center justify-center gap-1 rounded-xl border border-dashed border-strong bg-card hover:bg-sunken active:bg-press web:md:bg-page"
    >
      <Icon name={icon} size={22} />
      <Text kind="help" tone="quiet" className="text-center font-semibold">
        {label}
      </Text>
    </Pressable>
  );
}
