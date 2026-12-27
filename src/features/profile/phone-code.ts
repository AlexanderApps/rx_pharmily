import { FunctionsHttpError } from "@supabase/supabase-js";
import { toAppError } from "@/lib/app-error";
import type { Owner } from "@/lib/private-files";
import { supabase } from "@/lib/supabase";

interface Answer {
  ok?: boolean;
  error?: string;
  /** Only while no SMS service is connected: the code, instead of a text with it. */
  devCode?: string;
}

/** What to tell the person when it failed, or null when it worked. */
async function ask(owner: Owner, body: { action: "start" } | { action: "check"; code: string }): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke<Answer>("phone-verification", {
    body: { ...body, entityType: owner.type, entityId: owner.id },
  });
  if (error instanceof FunctionsHttpError) {
    // The function says in plain words what is wrong, but only in the answer itself.
    const answer: Answer = await (error.context as Response).json().catch(() => ({}));
    return answer.error ?? toAppError({ status: (error.context as Response).status }).message;
  }
  if (error) return toAppError({ message: "network request failed" }).message;
  // A code that comes back here proves nothing about the phone.
  if (data?.devCode && !__DEV__) return "Codes can't be sent by SMS yet. Try again later.";
  if (data?.devCode) console.info(`[phone] code: ${data.devCode}`);
  return data?.ok ? null : (data?.error ?? "Something went wrong. Please try again.");
}

export const sendPhoneCode = (owner: Owner) => ask(owner, { action: "start" });
export const checkPhoneCode = (owner: Owner, code: string) => ask(owner, { action: "check", code });
