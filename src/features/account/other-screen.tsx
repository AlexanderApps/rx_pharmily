import { Redirect, router, useGlobalSearchParams, usePathname } from "expo-router";
import { movedHref } from "@/features/notifications/links";
import { useFrame } from "@/shared/layout/frame-context";
import { currentHref } from "@/shared/layout/nav";
import { Page } from "@/shared/layout/page";
import { StateView } from "@/shared/ui/state-view";

/**
 * Every address without a page of its own: one of the previous app goes to its new page,
 * the admin's part isn't built yet and says so, and anything else doesn't exist.
 */
export function OtherScreen() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const { links, nav } = useFrame();
  const moved = movedHref(pathname, params);
  if (moved) return <Redirect href={moved} />;

  const goHome = { label: "Go to Home", kind: "outline", onPress: () => router.replace(links.home) } as const;
  const items = nav.flatMap((group) => group.items);
  const section = pathname.startsWith("/admin") ? items.find((item) => String(item.href) === currentHref(nav, pathname)) : undefined;
  return (
    <Page title={section?.label ?? "Page not found"} back={{ label: "Home", href: links.home }}>
      {section ? (
        <StateView
          icon={section.icon}
          tone="blue"
          title={`${section.label} is still being built`}
          text="Until it's ready, use it in the current app."
          action={goHome}
        />
      ) : (
        <StateView icon="file-search-outline" title="There is no such page" text="Check the address, or start from Home." action={goHome} />
      )}
    </Page>
  );
}
