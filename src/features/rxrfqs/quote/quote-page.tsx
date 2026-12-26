import type { Href } from "expo-router";
import type { PageInfo } from "@/shared/layout/page-info";
import type { QuoteForm } from "./use-quote";

/** The bar of every page of a quote. Drafts keep themselves, so there is nothing to save by hand. */
export function quotePage({ request, send, startAgain }: QuoteForm): PageInfo {
  return {
    title: "Send quote",
    subtitle: "Draft kept on this device",
    back: { label: request.code, href: `/rfqs/record?id=${request.id}` as Href },
    actions: [
      { label: "Send quote", icon: "send-outline", kind: "main", busyLabel: "Sending", onPress: send },
      { label: "Start again", icon: "restart", kind: "menu", isDanger: true, onPress: startAgain },
    ],
  };
}
