import { router } from "expo-router";
import { useMyProfile, useRefreshMe, type MyProfile } from "@/features/profile/my-profile";
import { SettingsPage } from "@/features/settings/settings-page";
import { toAppError } from "@/lib/app-error";
import type { Owner } from "@/lib/private-files";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { FormSection } from "@/shared/layout/form-page";
import { useFrame } from "@/shared/layout/frame-context";
import { Banner } from "@/shared/ui/banner";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { formatShortDate } from "@/shared/utils/format-date";
import { sendForChecking, useDocuments } from "./api";
import { Documents } from "./documents";
import { StepList } from "./step-list";

const PAGE = {
  at: "verification",
  title: "Verification",
  note: "Only verified professionals can quote, post, claim and apply.",
} as const;

export function VerificationScreen() {
  const { data: profile, error, refetch } = useMyProfile();
  if (profile) return <Mine profile={profile} />;
  return (
    <SettingsPage {...PAGE}>
      {error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton />}
    </SettingsPage>
  );
}

function Mine({ profile }: { profile: MyProfile }) {
  const { verification } = profile;
  const owner: Owner = { type: "user", id: profile.id };
  const { data: documents } = useDocuments(owner);
  const refreshMe = useRefreshMe();
  const canChange = verification === "unverified" || verification === "rejected";

  const send = async () => {
    if (!documents?.length) {
      toast.error("Add a photo of at least one document first.");
      return;
    }
    const isSure = await confirm({
      title: "Send your documents?",
      message: "An admin checks them within 1 to 2 business days. You can't change them until then.",
      confirmLabel: "Send",
    });
    if (!isSure) return;
    try {
      await sendForChecking(owner);
    } catch (error) {
      toast.error(`Not sent. ${toAppError(error).message}`);
      return;
    }
    await refreshMe();
    toast.success("Sent. You hear from us in 1 to 2 business days.");
  };

  return (
    <SettingsPage
      {...PAGE}
      actions={
        canChange
          ? [{ label: "Send for checking", icon: "send", kind: "main", busyLabel: "Sending", onPress: send }]
          : undefined
      }
      aside={
        <>
          {verification === "verified" ? null : (
            <FormSection title="How it goes">
              <StepList at={verification === "pending" ? 1 : 0} />
            </FormSection>
          )}
          <FormSection title="Who sees them">
            <Text kind="help" tone="faint">
              Only you and the admins who check them. Nobody else, not even your facility.
            </Text>
          </FormSection>
        </>
      }
    >
      <Standing {...profile} />
      {canChange ? <Missing {...profile} /> : null}
      <Documents owner={owner} canChange={canChange} />
    </SettingsPage>
  );
}

/** Where it stands now. Nothing before the first time. */
function Standing({ verification, sentAt, decidedAt, reason }: MyProfile) {
  if (verification === "rejected") {
    return (
      <Banner
        tone="red"
        icon="alert-circle-outline"
        title="Your documents were not accepted"
        text={reason ?? "Look at them again, and send better photos."}
        isTall
      />
    );
  }
  if (verification === "pending") {
    return (
      <Banner
        tone="amber"
        icon="clock-outline"
        title="Your documents are being checked"
        text={`${sentAt ? `Sent ${formatShortDate(sentAt)}. ` : ""}It takes 1 to 2 business days.`}
        isTall
      />
    );
  }
  if (verification === "verified") {
    return (
      <Banner
        tone="green"
        icon="shield-check-outline"
        title="You are verified"
        text={decidedAt ? `Since ${formatShortDate(decidedAt)}.` : undefined}
        isTall
      />
    );
  }
  return null;
}

/** The admin compares the documents with these. */
function Missing({ licenseNumber, phone }: MyProfile) {
  const { links } = useFrame();
  const missing = [licenseNumber ? null : "licence number", phone ? null : "phone number"].filter(Boolean).join(" or ");
  if (!missing) return null;
  return (
    <Banner
      tone="amber"
      icon="card-account-details-outline"
      title={`Your profile has no ${missing} yet`}
      text="Add what you have before you send your documents. An admin compares them."
      action={{ label: "Add", onPress: () => router.push(links.profile) }}
      isTall
    />
  );
}
