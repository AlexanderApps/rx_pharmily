import { Redirect, router, useGlobalSearchParams, usePathname } from "expo-router";
import { movedHref } from "@/features/notifications/links";
import { useFrame } from "@/shared/layout/frame-context";
import { currentHref } from "@/shared/layout/nav";
import { Page } from "@/shared/layout/page";
import { StateView } from "@/shared/ui/state-view";
import { sectionTitle } from "./sections";

/**
 * Every address without a page of its own: one of the previous app goes to its new page,
 * a section that isn't built yet says so, and anything else doesn't exist.
 */
export function OtherScreen() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const { links, nav } = useFrame();
  const moved = movedHref(pathname, params);
  if (moved) return <Redirect href={moved} />;

  const goHome = { label: "Go to Home", kind: "outline", onPress: () => router.replace(links.home) } as const;
  const section = nav.flatMap((group) => group.items).find((item) => String(item.href) === currentHref(nav, pathname));
  const title = section?.label ?? sectionTitle(pathname);
  return (
    <Page title={title ?? "Page not found"} back={{ label: "Home", href: links.home }}>
      {title ? (
        <StateView
          icon={section?.icon ?? "hammer-wrench"}
          tone="blue"
          title={`${title} is still being built`}
          text="Until it's ready, use it in the current app."
          action={goHome}
        />
      ) : (
        <StateView icon="file-search-outline" title="There is no such page" text="Check the address, or start from Home." action={goHome} />
      )}
    </Page>
  );
}
