import { Redirect, router, useGlobalSearchParams, usePathname } from "expo-router";
import { ADMIN_HUB, adminPageAt } from "@/features/admin/pages";
import { useMe } from "@/features/auth/me";
import { movedHref } from "@/features/notifications/links";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { StateView } from "@/shared/ui/state-view";

/**
 * Every address without a page of its own: one of the previous app goes to its new page,
 * a page for admins that isn't built yet says so, and anything else doesn't exist.
 */
export function OtherScreen() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const { isAdmin, isSuperadmin } = useMe();
  const { links } = useFrame();
  const moved = movedHref(pathname, params);
  if (moved) return <Redirect href={moved} />;

  const goHome = { label: "Go to Home", kind: "outline", onPress: () => router.replace(links.home) } as const;
  const section = isAdmin ? adminPageAt(pathname, isSuperadmin) : undefined;
  return (
    <Page title={section?.label ?? "Page not found"} back={section ? ADMIN_HUB : { label: "Home", href: links.home }}>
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
