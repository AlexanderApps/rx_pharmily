import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useEffect } from "react";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { PartlySent } from "@/lib/change-rows";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { formatCurrency } from "@/shared/utils/format";
import { rxRfqKeys, type RxRfqRecord } from "../api";
import { draftKey, useQuoteDrafts } from "./drafts-store";
import {
  changeFacility,
  fillIn,
  newQuote,
  totalsOf,
  whatIsMissing,
  type QuoteDraft,
  type QuoteField,
  type QuoteLine,
  type QuoteTotals,
} from "./quote-draft";
import { sendQuote } from "./send-quote";
import { useSuggestions, type Suggestions } from "./use-suggestions";

export interface QuoteForm {
  request: RxRfqRecord;
  draft: QuoteDraft;
  /** The facilities this person can quote for: theirs, except the one that asked. */
  facilities: { id: string; name: string }[];
  suggestions: Suggestions;
  totals: QuoteTotals;
  errors: Partial<Record<QuoteField, string>>;
  change: (values: Partial<QuoteDraft>) => void;
  changeLine: (itemId: string, how: (line: QuoteLine) => QuoteLine) => void;
  setFacility: (facilityId: string) => void;
  send: () => Promise<void>;
  startAgain: () => Promise<void>;
}

const NAMES: Record<QuoteField, string> = {
  facility: "who is offering",
  items: "a price",
  alternative: "what you offer as an alternative",
  deliveryDate: "a later delivery day",
  validUntil: "a later “valid until”",
  payment: "when you want to be paid",
};

interface QuoteOptions {
  request: RxRfqRecord;
  draft: QuoteDraft;
  facilities: { id: string; name: string }[];
  isTried: boolean;
  onTried: () => void;
}

/** One quote being written, on the table of a PC or over the pages of a phone. */
export function useQuote({ request, draft, facilities, isTried, onTried }: QuoteOptions): QuoteForm {
  const me = useMe();
  const client = useQueryClient();
  const key = draftKey(me.id, request.id);
  const store = useQuoteDrafts.getState();
  const suggestions = useSuggestions(request, draft.facilityId);
  const totals = totalsOf(draft);
  const missing = whatIsMissing(draft, request.deadline);

  const { isReady, of } = suggestions;
  const mustFill = isReady && draft.facilityId !== draft.filledFor;
  useEffect(() => {
    if (mustFill) useQuoteDrafts.getState().change(key, (before) => fillIn(before, of));
  }, [mustFill, key, of]);

  const change = (values: Partial<QuoteDraft>) => store.change(key, (before) => ({ ...before, ...values }));

  const send = async (): Promise<void> => {
    const fields = Object.keys(missing) as QuoteField[];
    if (fields.length) {
      onTried();
      const names = fields.map((field) => NAMES[field]);
      const last = names.pop();
      toast.info(`Still missing: ${names.length ? `${names.join(", ")} and ` : ""}${last}.`);
      return;
    }
    const { left, priced, grand } = totals;
    const isSure = await confirm({
      title: `Send this quote of ${formatCurrency(grand, request.currency)}?`,
      message: [
        left ? `${left} ${left === 1 ? "item has" : "items have"} no price and will show as not offered.` : null,
        `${request.facilityName} sees your ${priced === 1 ? "price" : "prices"} straight away. You can't change them here afterwards.`,
      ]
        .filter(Boolean)
        .join(" "),
      confirmLabel: "Send quote",
      cancelLabel: "Not yet",
    });
    if (!isSure) return;
    try {
      await sendQuote(draft, request, me.id);
    } catch (error) {
      if (error instanceof PartlySent) {
        change({ isPartlySent: true });
        toast.error("Only part of your quote was sent. Send it again to finish it.");
        return;
      }
      const { kind, message } = toAppError(error);
      toast.error(kind === "not-found" ? "This request closed for quotes. Yours was not sent." : `Quote not sent. ${message}`);
      return;
    }
    toast.success(`Quote sent to ${request.facilityName}`);
    await client.invalidateQueries({ queryKey: rxRfqKeys.all });
    // Back to the request, over the pages of a phone if there are any.
    router.dismissTo(`/rfqs/record?id=${request.id}` as Href);
    store.remove(key);
  };

  const startAgain = async () => {
    const isSure = await confirm({
      title: "Start this quote again?",
      message: "Everything you filled in here will be lost.",
      confirmLabel: "Start again",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (isSure) store.set(key, newQuote(request, facilities.map((facility) => facility.id)));
  };

  return {
    request,
    draft,
    facilities,
    suggestions,
    totals,
    errors: isTried ? missing : {},
    change,
    changeLine: (itemId, how) =>
      store.change(key, (before) => ({
        ...before,
        lines: before.lines.map((line) => (line.itemId === itemId ? how(line) : line)),
      })),
    setFacility: (facilityId) => store.change(key, (before) => changeFacility(before, facilityId)),
    send,
    startAgain,
  };
}
