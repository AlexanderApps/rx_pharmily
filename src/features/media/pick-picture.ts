import * as ImagePicker from "expo-image-picker";
import { AppError } from "@/lib/app-error";
import { uploadAppImage } from "@/lib/app-image-storage";

/** A square picture for a person, facility or organization. Its address once it is stored, or null when nothing was chosen. */
export async function pickPicture(place: "avatars" | "logos"): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  const photo = result.assets?.[0];
  if (result.canceled || !photo) return null;
  const stored = await uploadAppImage(photo.uri, place, photo.fileName ?? "photo.jpg");
  if (!stored.ok) throw new AppError("other", stored.error);
  return stored.url;
}
