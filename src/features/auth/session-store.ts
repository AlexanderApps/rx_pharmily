import type { AuthError, Session } from "@supabase/supabase-js";
import { create } from "zustand";
import { clearOutbox } from "@/features/chat/outbox";
import { removeOtherPushDevices, removePushDevice } from "@/features/notifications/push";
import { toAppError } from "@/lib/app-error";
import { queryClient } from "@/lib/query-client";
import { supabase } from "@/lib/supabase";
import { forgetOpenedPage } from "./next-page";
import { CURRENT_TERMS_VERSION } from "./types/auth.types";

interface SessionState {
  session: Session | null;
  /** False until the saved session has been read. Show nothing personal before that. */
  isReady: boolean;
  /** A reset code signs the person in before the new password is saved. Until it is, they stay on that page. */
  isResetting: boolean;
  /** They logged out themselves, so the next person to sign in starts at Home. */
  didLogOut: boolean;
}

export const useSessionStore = create<SessionState>(() => ({
  session: null,
  isReady: false,
  isResetting: false,
  didLogOut: false,
}));

/** Call once, in the root layout. */
export function startSession(): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const previous = useSessionStore.getState().session?.user.id;
    // Someone else on the same phone must never see the last person's lists.
    if (previous && previous !== session?.user.id) {
      queryClient.clear();
      clearOutbox();
    }
    if (previous) forgetOpenedPage();
    useSessionStore.setState({ session, isReady: true, ...(session ? { didLogOut: false } : {}) });
  });
  return () => data.subscription.unsubscribe();
}

export const PASSWORD_LENGTH = 6;

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match.",
  email_not_confirmed: "Confirm your email first. We sent you a link.",
  email_address_invalid: "Check the email address.",
  validation_failed: "Check the email address.",
  user_already_exists: "There is already an account with this email. Sign in instead.",
  email_exists: "There is already an account with this email. Sign in instead.",
  weak_password: "Choose a longer password, or one that is harder to guess.",
  same_password: "That is your current password. Choose a new one.",
  otp_expired: "That code is wrong or has expired.",
  otp_disabled: "That code is wrong or has expired.",
  over_email_send_rate_limit: "Too many emails were sent. Wait a few minutes and try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
};

/** What to tell the person when signing in, up or resetting fails. */
export function authMessage(error: Pick<AuthError, "code" | "message">): string {
  return MESSAGES[error.code ?? ""] ?? toAppError(error).message;
}

// Each of these resolves to a message to show, or null when it worked.

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error && authMessage(error);
}

export async function signUp(details: { fullName: string; email: string; password: string }): Promise<{
  message: string | null;
  /** The account is made, and waits for the link in the email. */
  needsConfirmation: boolean;
}> {
  const { data, error } = await supabase.auth.signUp({
    email: details.email.trim(),
    password: details.password,
    // The database copies these to the profile. The form can't be sent without agreeing.
    options: {
      data: { full_name: details.fullName.trim(), terms_accepted: true, terms_version: CURRENT_TERMS_VERSION },
    },
  });
  return { message: error && authMessage(error), needsConfirmation: !error && !data.session };
}

/** The answer is the same whether or not the email has an account, so nobody can find out who does. */
export async function sendResetCode(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  return error && authMessage(error);
}

/** Checks the code from the email, then saves the new password. They are signed in afterwards. */
export async function resetPassword(email: string, code: string, password: string): Promise<string | null> {
  const { session } = useSessionStore.getState();
  useSessionStore.setState({ isResetting: true });
  // The code works once. After a refused password they are already in, and only that is tried again.
  if (!session) {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: "recovery" });
    if (error) {
      useSessionStore.setState({ isResetting: false });
      return authMessage(error);
    }
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return authMessage(error);
  useSessionStore.setState({ isResetting: false });
  return null;
}

export function stopResetting(): void {
  useSessionStore.setState({ isResetting: false });
}

/** Asks for the password they have now first, so that an open phone isn't enough to lock someone out. */
export async function changePassword(email: string, now: string, next: string): Promise<{ field: "now" | "next"; message: string } | null> {
  const check = await supabase.auth.signInWithPassword({ email, password: now });
  if (check.error) {
    const isWrong = check.error.code === "invalid_credentials";
    return { field: "now", message: isWrong ? "That isn't your password." : authMessage(check.error) };
  }
  const { error } = await supabase.auth.updateUser({ password: next });
  return error && { field: "next", message: authMessage(error) };
}

export async function signOutOthers(userId: string): Promise<string | null> {
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) return authMessage(error);
  try {
    await removeOtherPushDevices(userId);
    return null;
  } catch (failure) {
    return toAppError(failure).message;
  }
}

/** After the account is deleted there is nothing left to tell the server. */
export async function forgetSession(): Promise<void> {
  useSessionStore.setState({ didLogOut: true, isResetting: false });
  await supabase.auth.signOut({ scope: "local" });
}

export async function signOut(): Promise<void> {
  useSessionStore.setState({ didLogOut: true, isResetting: false });
  await removePushDevice();
  // "local" signs out this device only, and works without a connection.
  await supabase.auth.signOut({ scope: "local" });
}
