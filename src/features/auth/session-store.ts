import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import { queryClient } from "@/lib/query-client";
import { toAppError } from "@/lib/app-error";
import { supabase } from "@/lib/supabase";

interface SessionState {
  session: Session | null;
  /** False until the saved session has been read. Show nothing personal before that. */
  isReady: boolean;
}

export const useSessionStore = create<SessionState>(() => ({ session: null, isReady: false }));

/** Call once, in the root layout. */
export function startSession(): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const previous = useSessionStore.getState().session?.user.id;
    // Someone else on the same phone must never see the last person's lists.
    if (previous && previous !== session?.user.id) queryClient.clear();
    useSessionStore.setState({ session, isReady: true });
  });
  return () => data.subscription.unsubscribe();
}

/** Resolves to a message to show, or null when it worked. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (!error) return null;
  if (error.code === "invalid_credentials") return "That email and password don't match.";
  if (error.code === "email_not_confirmed") return "Confirm your email first. We sent you a link.";
  return toAppError(error).message;
}

export async function signOut(): Promise<void> {
  // "local" signs out this device only, and works without a connection.
  await supabase.auth.signOut({ scope: "local" });
}
