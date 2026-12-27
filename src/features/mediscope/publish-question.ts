import type { AudienceScope } from "@/features/audience/audience";
import type { ConfirmOptions } from "@/shared/hooks/use-confirm";

/** Asked before others can see a search, from the form and from the draft itself. */
export const publishQuestion = (scope: AudienceScope): ConfirmOptions => ({
  title: "Publish this search?",
  message:
    scope === "All"
      ? "Every pharmacy can see it and answer. They get a notification."
      : "The facilities you chose can see it and answer. They get a notification.",
  confirmLabel: "Publish",
});
