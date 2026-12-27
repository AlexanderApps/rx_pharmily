import type { Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { professionName, verifiedName } from "@/features/profile/words";
import { APP_VERSION } from "@/lib/app-version";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { Avatar } from "@/shared/ui/avatar";
import { Card } from "@/shared/ui/card";
import { MenuGroup, MenuRow } from "@/shared/ui/menu-group";
import { Text } from "@/shared/ui/text";
import { Verified } from "@/shared/ui/verified";
import { VerificationBanner } from "./verification-banner";

export function AccountScreen() {
  const me = useMe();
  const { person, links, onSignOut } = useFrame();
  const about = [professionName(me.profession), me.facilities[0]?.name].filter(Boolean).join(", ") || me.email;
  return (
    <Page isTab title="Account" subtitle="Your profile, history and settings">
      <ScrollView contentContainerClassName="gap-5 p-4 pb-8 web:md:w-full web:md:max-w-[640px] web:md:self-center web:md:p-6">
        <Card href={links.profile} label={`${me.fullName}, my profile`}>
          <View className="flex-row items-center gap-3.5">
            <Avatar {...person} size={64} />
            <View className="min-w-0 flex-1">
              <Text kind="section" numberOfLines={2}>
                {me.fullName}
              </Text>
              <Text tone="quiet" numberOfLines={2}>
                {about}
              </Text>
              {me.verification === "verified" ? (
                <Verified label={verifiedName(me.profession)} />
              ) : null}
            </View>
          </View>
        </Card>
        <VerificationBanner />
        <MenuGroup title="Profiles">
          <MenuRow icon="card-account-details-outline" label="My profile" href={links.profile} />
          <MenuRow icon="domain" label="My facilities" value={me.facilities.length ? String(me.facilities.length) : undefined} href={links.facilities} />
        </MenuGroup>
        <MenuGroup title="Activity">
          <MenuRow icon="bookmark-outline" label="Bookmarks" href={"/bookmarks" as Href} />
          <MenuRow icon="history" label="History" href={links.history} />
        </MenuGroup>
        <MenuGroup title="App">
          <MenuRow icon="bell-outline" label="Notifications" href={links.notices} />
          <MenuRow icon="cog-outline" label="Settings" href={links.settings} />
          {me.isAdmin ? <MenuRow icon="shield-crown-outline" label="Admin hub" href={"/admin" as Href} /> : null}
          <MenuRow icon="logout" label="Log out" isDanger onPress={onSignOut} />
        </MenuGroup>
        <Text kind="help" tone="faint" className="text-center">
          Version {APP_VERSION}
        </Text>
      </ScrollView>
    </Page>
  );
}
