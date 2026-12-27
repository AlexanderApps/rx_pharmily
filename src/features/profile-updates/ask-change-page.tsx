import type { Href } from "expo-router";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { FormPage } from "@/shared/layout/form-page";
import { goBack } from "@/shared/layout/phone-header";
import { LEAVE, type AskChangeProps } from "./ask-change-dialog";
import { AskChangeFields } from "./ask-change-fields";
import { useAskChange } from "./use-ask-change";

/** The form as a page of its own, on a phone. */
export function AskChangePage({ back, ...props }: AskChangeProps & { back: { label: string; href: Href } }) {
  const form = useAskChange(props);
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: form.isUnsent, ...LEAVE });
  return (
    <FormPage
      page={{
        title: form.isFree ? "Edit the details" : "Ask for a change",
        subtitle: back.label,
        back,
        actions: [
          {
            label: form.isFree ? "Save" : "Send to an admin",
            icon: form.isFree ? "content-save-outline" : "send",
            kind: "main",
            busyLabel: form.isFree ? "Saving" : "Sending",
            onPress: async () => {
              if (!(await form.send())) return;
              allowLeaving();
              goBack(back.href);
            },
          },
        ],
      }}
    >
      <AskChangeFields {...form} />
    </FormPage>
  );
}
