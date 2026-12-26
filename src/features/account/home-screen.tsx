import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { canSee, useMe } from "@/features/auth/me";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { Shortcut } from "@/shared/ui/app-grid";
import { Icon } from "@/shared/ui/icon";
import { StateView } from "@/shared/ui/state-view";
import { Text } from "@/shared/ui/text";
import { MARKETPLACE_APPS, TOOL_APPS } from "./apps";
import { VerificationBanner } from "./verification-banner";

/** The top of Home. What is happening in the network comes with stage 6. */
export function HomeScreen() {
  const me = useMe();
  const { links } = useFrame();
  const shortcuts = [...MARKETPLACE_APPS, ...TOOL_APPS].filter((app) => canSee(me, app.feature)).slice(0, 5);
  return (
    <Page isTab title="RxPharmily" subtitle="What's happening in your network">
      <ScrollView contentContainerClassName="gap-4 p-4 pb-8 web:md:w-full web:md:max-w-[760px] web:md:self-center web:md:p-6">
        <Pressable
          role="button"
          onPress={() => router.push(links.search)}
          className="min-h-12 flex-row items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5 active:bg-sunken web:md:hidden"
        >
          <Icon name="magnify" size={20} tone="faint" />
          <Text tone="faint">Search RxPharmily</Text>
        </Pressable>
        <View className="flex-row justify-between web:md:hidden">
          {shortcuts.map(({ feature, ...app }) => (
            <Shortcut key={feature} {...app} />
          ))}
        </View>
        <VerificationBanner />
        <StateView
          icon="home-outline"
          tone="blue"
          title={`Welcome, ${me.fullName.split(" ")[0]}`}
          text="Your feed is still being built. RxRFQs and Notifications already show real records."
        />
      </ScrollView>
    </Page>
  );
}
