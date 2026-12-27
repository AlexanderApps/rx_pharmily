import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { PartlySent } from "@/lib/change-rows";
import { toast } from "@/shared/hooks/use-toast";
import { donationKeys, isAvailable, NotEnough, sendClaim, type Claim, type Donation, type Item } from "../api";
import { newClaim, toSend, togglePick, whatIsMissing, type ClaimErrors, type ClaimForm } from "./claim-draft";

export interface ClaimFormState {
  form: ClaimForm;
  left: Item[];
  facilities: { id: string; name: string }[];
  errors: ClaimErrors;
  change: (values: Partial<ClaimForm>) => void;
  toggle: (itemId: string) => void;
  setQuantity: (itemId: string, quantity: number) => void;
  send: () => Promise<void>;
}

/** What this person asks for from the open donation. It starts again when another one is opened. */
export function useClaimForm(donation: Donation | undefined, itemId: string | undefined, unfinished: Claim | undefined): ClaimFormState {
  const me = useMe();
  const client = useQueryClient();
  // Whoever gives it can't claim it, also when they have another facility.
  const facilities = me.facilities.filter((facility) => facility.id !== donation?.facilityId);
  const key = `${donation?.id}:${itemId}`;
  const start = () => ({ key, isTried: false, form: newClaim(facilities, itemId, unfinished?.id) });
  const [state, setState] = useState(start);
  // The one that stopped halfway in this very form keeps what was filled in.
  if (state.key !== key || (unfinished && unfinished.id !== state.form.id)) setState(start());
  const { form, isTried } = state;
  const left = donation?.items.filter((item) => isAvailable(item)) ?? [];
  const update = (change: (before: ClaimForm) => ClaimForm) =>
    setState((before) => ({ ...before, form: change(before.form) }));

  const send = async (): Promise<void> => {
    const claim = toSend(form, left);
    if (!claim || !donation) {
      setState((before) => ({ ...before, isTried: true }));
      return;
    }
    const refresh = () => client.invalidateQueries({ queryKey: donationKeys.all });
    try {
      await sendClaim(claim, donation.id, me.id);
    } catch (error) {
      if (error instanceof PartlySent) {
        toast.error("Your claim arrived without its items. Send it again to finish it.");
      } else if (error instanceof NotEnough) {
        toast.error(`Not sent. There isn't that much ${error.product} left any more.`);
        void refresh();
      } else {
        const { kind, message } = toAppError(error);
        toast.error(kind === "not-found" ? "Not sent. This donation is closed." : `Not sent. ${message}`);
        if (kind === "not-found") void refresh();
      }
      return;
    }
    toast.success(`Claim sent to ${donation.facilityName}`);
    await refresh();
  };

  return {
    form,
    left,
    facilities,
    errors: isTried ? whatIsMissing(form, left) : { quantity: {} },
    change: (values) => update((before) => ({ ...before, ...values })),
    toggle: (id) => update((before) => togglePick(before, id)),
    setQuantity: (id, quantity) =>
      update((before) => {
        const pick = before.picked[id];
        return pick ? { ...before, picked: { ...before.picked, [id]: { ...pick, quantity } } } : before;
      }),
    send,
  };
}
