import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { formatCurrency } from "@/shared/utils/format";
import { formatDate } from "@/shared/utils/format-date";
import { timeLeft } from "@/shared/utils/time-left";
import { rxRfqKeys, type RxRfqRecord } from "../api";
import { awardQuote, type QuoteRecord } from "./api";

/** Asks, awards, and goes back to the request, which then says who won. */
export function useAward(request: RxRfqRecord | null | undefined): (quote: QuoteRecord) => Promise<void> {
  const client = useQueryClient();
  return async (quote) => {
    if (!request) return;
    const asked = request.items.length;
    const isOver = new Date(quote.validUntil).getTime() < Date.now();
    const isSure = await confirm({
      title: `Award to ${quote.vendorName}?`,
      message: [
        `${formatCurrency(quote.total, quote.currency)} for ${quote.itemCount} of ${asked} ${asked === 1 ? "item" : "items"}.`,
        isOver ? `These prices were only valid until ${formatDate(quote.validUntil)}.` : null,
        timeLeft(request.deadline).state !== "over" && request.status === "published"
          ? "No more quotes can come in after this."
          : null,
        "They get a notification. It can't be undone.",
      ]
        .filter(Boolean)
        .join(" "),
      confirmLabel: "Award",
      cancelLabel: "Not yet",
    });
    if (!isSure) return;
    try {
      await awardQuote(request.id, quote.id);
    } catch (error) {
      const { kind, message } = toAppError(error);
      // Show what is true now, such as a colleague's award.
      void client.invalidateQueries({ queryKey: rxRfqKeys.all });
      toast.error(kind === "not-allowed" ? "Not awarded. The request changed in the meantime." : `Not awarded. ${message}`);
      return;
    }
    toast.success(`Awarded to ${quote.vendorName}`);
    await client.invalidateQueries({ queryKey: rxRfqKeys.all });
    router.dismissTo(`/rfqs/record?view=mine&id=${request.id}` as Href);
  };
}
