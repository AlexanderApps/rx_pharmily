import { View } from "react-native";
import type { MyProfile } from "@/features/profile/my-profile";
import { confirm } from "@/shared/hooks/use-confirm";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { AskChangeFields } from "./ask-change-fields";
import { useAskChange } from "./use-ask-change";

export const LEAVE = {
  title: "Leave without sending?",
  message: "What you filled in is lost.",
  confirmLabel: "Leave",
  cancelLabel: "Stay",
} as const;

export const valuesOf = ({ fullName, title, profession, licenseNumber, role, phone }: MyProfile) => ({
  fullName,
  title,
  profession: profession ?? "",
  licenseNumber,
  role,
  phone,
});

/** On a PC, over the profile. A phone has a page for it. */
export function AskChangeDialog({ isOpen, ...props }: { profile: MyProfile; isOpen: boolean; onClose: () => void }) {
  return isOpen ? <Dialog {...props} /> : null;
}

function Dialog({ profile, onClose }: { profile: MyProfile; onClose: () => void }) {
  const form = useAskChange({ type: "user", id: profile.id }, valuesOf(profile));
  const close = async () => {
    if (!form.isUnsent || (await confirm({ ...LEAVE, destructive: true }))) onClose();
  };
  return (
    <Sheet
      title="Ask for a change"
      isOpen
      isWide
      onClose={() => void close()}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={close} />
          <Button
            isWide="phone"
            label="Send to an admin"
            busyLabel="Sending"
            onPress={async () => {
              if (await form.send()) onClose();
            }}
          />
        </>
      }
    >
      <View className="gap-3.5 px-5 pb-1 pt-1">
        <AskChangeFields {...form} />
      </View>
    </Sheet>
  );
}
