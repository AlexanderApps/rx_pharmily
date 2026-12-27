import * as ImagePicker from "expo-image-picker";
import { useMe } from "@/features/auth/me";
import { AppError, toAppError } from "@/lib/app-error";
import { uploadAppImage } from "@/lib/app-image-storage";
import { changeRow } from "@/lib/change-rows";
import { toast } from "@/shared/hooks/use-toast";
import { useLayout } from "@/shared/layout/use-layout";
import { Button } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/icon-button";
import { MenuButton } from "@/shared/ui/menu-button";
import { useRefreshMe } from "./my-profile";

/** Everyone sees the new picture as soon as it is stored. */
export function PhotoButton({ hasPhoto }: { hasPhoto: boolean }) {
  const { id } = useMe();
  const refreshMe = useRefreshMe();
  const isPhone = useLayout() === "phone";

  const save = async (find: () => Promise<string | null>) => {
    try {
      await changeRow("profiles", "my picture", id, { avatar_url: await find() });
      await refreshMe();
    } catch (error) {
      toast.error(`Your photo didn't change. ${toAppError(error).message}`);
    }
  };

  const choose = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    const photo = result.assets?.[0];
    if (result.canceled || !photo) return;
    await save(async () => {
      const stored = await uploadAppImage(photo.uri, "avatars", photo.fileName ?? "photo.jpg");
      if (!stored.ok) throw new AppError("other", stored.error);
      return stored.url;
    });
  };

  const remove = () => save(async () => null);
  if (isPhone) {
    return hasPhoto ? (
      <MenuButton
        label="Your photo"
        buttonLabel="Change photo"
        icon="camera-outline"
        items={[
          { label: "Choose another photo", icon: "image-outline", onPress: () => void choose() },
          { label: "Remove photo", icon: "trash-can-outline", isDanger: true, onPress: () => void remove() },
        ]}
      />
    ) : (
      <IconButton icon="camera-outline" label="Add photo" onPress={choose} />
    );
  }
  return (
    <>
      {hasPhoto ? <Button kind="plain" label="Remove" busyLabel="Removing" onPress={remove} /> : null}
      <Button
        kind="outline"
        icon="camera-outline"
        label={hasPhoto ? "Change photo" : "Add photo"}
        busyLabel="Adding"
        onPress={choose}
      />
    </>
  );
}
