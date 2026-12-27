import { router } from "expo-router";
import { useMe } from "@/features/auth/me";
import { useFrame } from "@/shared/layout/frame-context";
import { Banner } from "@/shared/ui/banner";

/** Where someone stands with their verification. Nothing at all once they are verified. */
export function VerificationBanner() {
  const { verification } = useMe();
  const { links } = useFrame();
  const open = () => router.push(links.verification);
  if (verification === "pending") {
    return (
      <Banner tone="amber" icon="clock-outline" title="Your documents are being checked" text="You can browse in the meantime." isTall />
    );
  }
  if (verification === "rejected") {
    return (
      <Banner
        tone="red"
        icon="alert-circle-outline"
        title="Your documents were not accepted"
        text="See why, and send them again."
        action={{ label: "Send again", onPress: open }}
        isTall
      />
    );
  }
  if (verification === "unverified") {
    return (
      <Banner
        tone="blue"
        icon="shield-check-outline"
        title="Verify your account to send quotes"
        text="It takes 1 to 2 business days once you send your documents."
        action={{ label: "Start", onPress: open }}
        isTall
      />
    );
  }
  return null;
}
