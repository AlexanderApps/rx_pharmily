import * as ImagePicker from "expo-image-picker";
import { AppError, toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { newId } from "@/shared/utils/new-id";
import { MOST_BYTES, type Media, type MediaType } from "./media";

/** Stores a file and gives its address. Each section has its own place for them. */
export type StoreFile = (uri: string, fileName: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>;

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

interface PickOptions {
  type: MediaType;
  /** How many still fit. */
  room: number;
  store: StoreFile;
  /** Something was chosen, and is being stored. */
  onStart: () => void;
  onStored: (media: Media) => void;
}

/** From the phone's library or the computer. It says itself which ones are too large. */
async function chooseFiles(type: MediaType, room: number): Promise<ImagePicker.ImagePickerAsset[]> {
  const isPhotos = type === "image";
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: isPhotos ? ["images"] : ["videos"],
    allowsMultipleSelection: isPhotos && room > 1,
    selectionLimit: room,
    quality: 0.8,
  });
  if (result.canceled || !result.assets?.length) return [];
  // A browser doesn't keep to the limit.
  const chosen = result.assets.slice(0, room);
  const small = chosen.filter((asset) => (asset.fileSize ?? 0) <= MOST_BYTES);
  if (small.length < chosen.length) toast.error("Not added. Each one can be up to 20 MB.");
  return small;
}

/** Chooses files and stores them. It says what went wrong itself. */
export async function pickMedia({ type, room, store, onStart, onStored }: PickOptions): Promise<void> {
  const files = await chooseFiles(type, room);
  if (!files.length) return;
  onStart();
  try {
    for (const asset of files) onStored(await toStored(asset, type, store));
  } catch (error) {
    toast.error(`Not added. ${toAppError(error).message}`);
  }
}
