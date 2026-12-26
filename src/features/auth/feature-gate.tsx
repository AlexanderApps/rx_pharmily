import { router } from "expo-router";
import type { ReactNode } from "react";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import type { Feature } from "@/shared/layout/nav";
import { StateView } from "@/shared/ui/state-view";
import { useMe, type Me } from "./me";

const REASONS: Record<Me["verification"], { text: string; label?: string }> = {
  unverified: { text: "This is for verified professionals. Send your documents to join.", label: "Get verified" },
  pending: { text: "This opens as soon as your documents are checked. That takes 1 to 2 business days." },
  rejected: { text: "Your documents were not accepted. Send them again to join.", label: "Send again" },
  verified: { text: "This isn't part of your role. Ask an admin if you need it." },
};

/** Around a section's pages. The server refuses the data as well; this says why, and what to do. */
export function FeatureGate({ feature, title, children }: { feature: Feature; title: string; children: ReactNode }) {
  const me = useMe();
  const { links } = useFrame();
  if (me.features.includes(feature)) return children;
  const { text, label } = REASONS[me.verification];
  return (
    <Page title={title} back={{ label: "Home", href: links.home }}>
      <StateView
        icon="shield-lock-outline"
        tone="blue"
        title={me.verification === "verified" ? "Not available to you" : "Verification needed"}
        text={text}
        action={label ? { label, onPress: () => router.push(links.profile) } : undefined}
      />
    </Page>
  );
}
