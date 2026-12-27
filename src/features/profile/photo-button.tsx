import { useMe } from "@/features/auth/me";
import { pickPicture } from "@/features/media/pick-picture";
import { toAppError } from "@/lib/app-error";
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

  const save = async (url: string | null) => {
    await changeRow("profiles", "my picture", id, { avatar_url: url });
    await refreshMe();
  };
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (error) {
      toast.error(`Your photo didn't change. ${toAppError(error).message}`);
    }
  };
  const choose = () =>
    run(async () => {
      const url = await pickPicture("avatars");
      if (url) await save(url);
    });
  const remove = () => run(() => save(null));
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
