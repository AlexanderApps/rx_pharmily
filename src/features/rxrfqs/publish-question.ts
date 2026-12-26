import type { ConfirmOptions } from "@/shared/hooks/use-confirm";
import type { RxRfqVisibilityScope } from "./types/rxrfqs.types";

/** Asked before suppliers can see a request, from the form and from the draft itself. */
export const publishQuestion = (scope: RxRfqVisibilityScope): ConfirmOptions => ({
  title: "Publish this RxRFQ?",
  message:
    scope === "All"
      ? "Every supplier can see it and send a quote. They get a notification."
      : "The facilities you chose can see it and send a quote. They get a notification.",
  confirmLabel: "Publish",
});
