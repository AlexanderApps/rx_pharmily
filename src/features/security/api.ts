import { FunctionsHttpError } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import { run } from "@/lib/run";
import { supabase } from "@/lib/supabase";

export interface ClosingPlace {
  kind: "facility" | "organization";
  id: string;
  name: string;
}

/** What stands in the way of deleting the account, and what goes along with it. */
export interface Closing {
  /** Another admin takes that role away first. */
  isStaff: boolean;
  /** They run these, and others are still in them. */
  handOver: ClosingPlace[];
  /** Nobody else is in these. */
  closes: ClosingPlace[];
  /** Ads that are running or waiting. */
  ads: number;
}

export function useClosing(enabled: boolean) {
  const { id: userId } = useMe();
  return useQuery({
    queryKey: ["account-closing", userId],
    queryFn: ({ signal }) => run<Closing>("deleting my account", supabase.rpc("my_account_closing").abortSignal(signal)),
    enabled,
    // Someone may have left, or taken a facility over, a moment ago.
    staleTime: 0,
    gcTime: 0,
  });
}

export type Refusal = "wrong_password" | "hand_over_first" | "is_staff" | "signed_out" | "try_again" | "offline";

/** Null when the account is gone. */
export async function deleteMyAccount(password: string): Promise<Refusal | null> {
  const { error } = await supabase.functions.invoke("delete-account", { body: { password } });
  if (!error) return null;
  if (!(error instanceof FunctionsHttpError)) return "offline";
  const answer: { error?: string } = await (error.context as Response).json().catch(() => ({}));
  const known: Refusal[] = ["wrong_password", "hand_over_first", "is_staff", "signed_out"];
  return known.find((one) => one === answer.error) ?? "try_again";
}
