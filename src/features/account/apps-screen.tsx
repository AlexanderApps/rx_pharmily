import { ScrollView, View } from "react-native";
import { canSee, useMe } from "@/features/auth/me";
import { Page } from "@/shared/layout/page";
import { AppCard, AppGrid } from "@/shared/ui/app-grid";
import { Text } from "@/shared/ui/text";
import { MARKETPLACE_APPS, TOOL_APPS } from "./apps";
import { VerificationBanner } from "./verification-banner";

const GROUPS = [
  { title: "Marketplace", apps: MARKETPLACE_APPS },
  { title: "Tools", apps: TOOL_APPS },
];

/** Everything this person can use. A PC has the same in its sidebar. */
export function AppsScreen() {
  const me = useMe();
  return (
    <Page isTab title="Apps" subtitle="Everything you can use">
      <ScrollView contentContainerClassName="gap-6 p-4 pb-8 web:md:w-full web:md:max-w-[1000px] web:md:p-6">
        <VerificationBanner />
        {GROUPS.map(({ title, apps }) => {
          const mine = apps.filter((app) => canSee(me, app.feature));
          if (!mine.length) return null;
          return (
            <View key={title} className="gap-3">
              <Text kind="section" role="heading" aria-level={2}>
                {title}
              </Text>
              <AppGrid>
                {mine.map(({ feature, ...app }) => (
                  <AppCard key={feature} {...app} />
                ))}
              </AppGrid>
            </View>
          );
        })}
      </ScrollView>
    </Page>
  );
}
