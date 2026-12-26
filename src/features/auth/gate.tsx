import { Redirect, useGlobalSearchParams, usePathname, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { APP_VERSION } from "@/lib/app-version";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { Logo } from "@/shared/ui/logo";
import { ErrorView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { formatDateTime } from "@/shared/utils/format-date";
import { useNeedsUpdate } from "./app-settings";
import { acceptTerms, isRestricted, MeProvider, useMeQuery, type Me } from "./me";
import { MessageScreen } from "./message-screen";
import { nextParam, openedPage } from "./next-page";
import { signOut, useSessionStore } from "./session-store";
import { Agree } from "./sign-up-screen";

/** Shown for the moment it takes to find out who is here. */
export function Starting() {
  return (
    <View role="progressbar" aria-label="Starting" accessible className="flex-1 items-center justify-center bg-page">
      <Logo size={84} />
    </View>
  );
}

/**
 * In front of every page of the app. Lets someone through once they are signed in, on a
 * version that still works, not suspended, and have agreed to the terms, in that order.
 * The address never changes meanwhile, so afterwards they are where they wanted to be.
 */
export function SignedInGate({ children }: { children: ReactNode }) {
  const { session, isReady, isResetting, didLogOut } = useSessionStore();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const isIn = !!session && !isResetting;
  const update = useNeedsUpdate(isIn);
  const me = useMeQuery();

  if (!isReady) return <Starting />;
  if (!isIn) {
    const next = didLogOut ? undefined : (nextParam(pathname, params) ?? openedPage());
    return <Redirect href={{ pathname: "/sign-in", params: next ? { next } : {} } as Href} />;
  }
  // Before anything else: an old copy may not be able to load the profile.
  if (update.needsUpdate) return <UpdateScreen minimum={update.minimum} onCheck={update.check} />;
  if (!me.data) {
    if (!me.error) return <Starting />;
    return (
      <View className="flex-1 items-center justify-center bg-page">
        <View>
          <ErrorView error={toAppError(me.error)} onRetry={() => void me.refetch()} />
        </View>
        <Button kind="plain" label="Log out" onPress={signOut} />
      </View>
    );
  }
  if (isRestricted(me.data)) return <RestrictedScreen me={me.data} />;
  if (!me.data.hasAcceptedTerms) return <TermsScreen />;
  return <MeProvider value={me.data}>{children}</MeProvider>;
}

function UpdateScreen({ minimum, onCheck }: { minimum: string; onCheck: () => Promise<unknown> }) {
  const isWeb = Platform.OS === "web";
  return (
    <MessageScreen
      icon="update"
      tone="blue"
      title="Update to keep going"
      text={
        isWeb
          ? "There is a newer version of RxPharmily. Reload the page to use it."
          : "This version no longer works. Install the latest one. Your account and data are safe."
      }
      action={isWeb ? { label: "Reload", onPress: () => window.location.reload() } : { label: "Check again", onPress: onCheck }}
    >
      <Text kind="help" tone="faint" className="text-center">
        {`Yours is ${APP_VERSION}. The oldest that works is ${minimum}.`}
      </Text>
    </MessageScreen>
  );
}

function RestrictedScreen({ me }: { me: Me }) {
  const reason = me.restrictionReason ? ` Reason: ${me.restrictionReason}` : "";
  return (
    <MessageScreen
      icon={me.isBanned ? "account-cancel-outline" : "account-lock-outline"}
      tone={me.isBanned ? "red" : "amber"}
      title={me.isBanned ? "Your account is closed" : "Your account is suspended"}
      text={
        me.isBanned || !me.suspendedUntil
          ? `You can no longer use RxPharmily with this account.${reason}`
          : `Until ${formatDateTime(me.suspendedUntil)}.${reason}`
      }
      action={{ label: "Log out", onPress: signOut }}
    >
      <Text kind="help" tone="faint" className="text-center">
        If you think this is a mistake, contact support.
      </Text>
    </MessageScreen>
  );
}

function TermsScreen() {
  const [hasAgreed, setHasAgreed] = useState(false);
  const [error, setError] = useState<string>();

  const agree = async () => {
    if (!hasAgreed) return setError("Agree to the Terms and the Privacy Policy to continue.");
    setError(undefined);
    try {
      await acceptTerms();
    } catch (failure) {
      toast.error(toAppError(failure).message);
    }
  };

  return (
    <MessageScreen
      icon="file-document-check-outline"
      tone="blue"
      title="Our terms have changed"
      text="Read them and agree to go on."
    >
      <Agree isChecked={hasAgreed} onChange={setHasAgreed} error={error} />
      <Button label="Continue" busyLabel="Saving" onPress={agree} />
      <Button kind="plain" label="Log out" onPress={signOut} />
    </MessageScreen>
  );
}
