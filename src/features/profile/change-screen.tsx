import { Redirect } from "expo-router";
import { AskChangePage } from "@/features/profile-updates/ask-change-page";
import { toAppError } from "@/lib/app-error";
import { Page } from "@/shared/layout/page";
import { useLayout } from "@/shared/layout/use-layout";
import { RecordSkeleton } from "@/shared/ui/skeleton";
import { ErrorView } from "@/shared/ui/state-view";
import { checkedValues, useMyProfile } from "./my-profile";

const BACK = { label: "My profile", href: "/profile" } as const;

/** Asking for a change of one's own checked details. A PC opens a dialog over the profile. */
export function ChangeProfileScreen() {
  const isPhone = useLayout() === "phone";
  const { data: profile, error, refetch } = useMyProfile();
  if (!isPhone) return <Redirect href="/profile?ask=1" />;
  if (!profile) {
    return (
      <Page title="Ask for a change" back={BACK}>
        {error ? <ErrorView error={toAppError(error)} onRetry={() => void refetch()} /> : <RecordSkeleton />}
      </Page>
    );
  }
  // Until then they change it themselves, on their profile.
  if (profile.verification !== "verified") return <Redirect href="/profile" />;
  return <AskChangePage owner={{ type: "user", id: profile.id }} now={checkedValues(profile)} back={BACK} />;
}
