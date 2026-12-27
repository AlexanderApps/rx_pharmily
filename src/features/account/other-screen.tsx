import { Redirect, router, useGlobalSearchParams, usePathname } from "expo-router";
import { movedHref } from "@/features/notifications/links";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { StateView } from "@/shared/ui/state-view";

/**
 * Every address without a page of its own, or that this person may not open: one of the
 * previous app goes to its new page, and anything else doesn't exist.
 */
export function OtherScreen() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const { links } = useFrame();
  const moved = movedHref(pathname, params);
  if (moved) return <Redirect href={moved} />;

  return (
    <Page title="Page not found" back={{ label: "Home", href: links.home }}>
      <StateView
        icon="file-search-outline"
        title="There is no such page"
        text="Check the address, or start from Home."
        action={{ label: "Go to Home", kind: "outline", onPress: () => router.replace(links.home) }}
      />
    </Page>
  );
}
