import { Redirect } from "expo-router";
import { useMyProfile, type MyProfile } from "@/features/profile/my-profile";
import { toAppError } from "@/lib/app-error";
import { useUnsavedChangesGuard } from "@/shared/hooks/use-unsaved-changes-guard";
import { FormPage } from "@/shared/layout/form-page";
import { Page } from "@/shared/layout/page";
import { goBack } from "@/shared/layout/phone-header";
import { useLayout } from "@/shared/layout/use-layout";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { LEAVE, valuesOf } from "./ask-change-dialog";
import { AskChangeFields } from "./ask-change-fields";
import { useAskChange } from "./use-ask-change";

const PAGE = { title: "Ask for a change", subtitle: "My profile", back: { label: "My profile", href: "/profile" } } as const;

/** A page of its own on a phone. A PC opens the dialog over the profile. */
export function AskChangeScreen() {
  const isPhone = useLayout() === "phone";
  const { data: profile, error, refetch } = useMyProfile();
  if (!isPhone) return <Redirect href="/profile?ask=1" />;
  if (!profile) {
    return (
      <Page {...PAGE}>
        {error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton />}
      </Page>
    );
  }
  // Until then they change it themselves, on their profile.
  if (profile.verification !== "verified") return <Redirect href="/profile" />;
  return <Form profile={profile} />;
}

function Form({ profile }: { profile: MyProfile }) {
  const form = useAskChange({ type: "user", id: profile.id }, valuesOf(profile));
  const { allowLeaving } = useUnsavedChangesGuard({ hasUnsavedChanges: form.isUnsent, ...LEAVE });
  return (
    <FormPage
      page={{
        ...PAGE,
        actions: [
          {
            label: "Send to an admin",
            icon: "send",
            kind: "main",
            busyLabel: "Sending",
            onPress: async () => {
              if (!(await form.send())) return;
              allowLeaving();
              goBack("/profile");
            },
          },
        ],
      }}
    >
      <AskChangeFields {...form} />
    </FormPage>
  );
}
