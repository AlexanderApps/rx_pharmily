import { router, type Href } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useFrame } from "@/shared/layout/frame-context";
import { Page } from "@/shared/layout/page";
import { useThemeStore } from "@/shared/theme/theme-store";
import { AppCard, AppGrid, Shortcut } from "@/shared/ui/app-grid";
import { Avatar } from "@/shared/ui/avatar";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { MarketCard } from "@/shared/ui/market-card";
import { MenuGroup, MenuRow } from "@/shared/ui/menu-group";
import { Text } from "@/shared/ui/text";
import { Verified } from "@/shared/ui/verified";

const RFQS = "/preview/rfqs" as Href;
const DONATIONS = "/preview/donations" as Href;

const TALL = "gap-4 p-4 pb-8 web:md:w-full web:md:max-w-[760px] web:md:self-center web:md:p-6";

export function HomePreview() {
  const { links } = useFrame();
  return (
    <Page isTab title="RxPharmily" subtitle="What's happening in your network">
      <ScrollView contentContainerClassName={TALL}>
        <Pressable
          role="button"
          onPress={() => router.push(links.search)}
          className="min-h-12 flex-row items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5 active:bg-sunken web:md:hidden"
        >
          <Icon name="magnify" size={20} tone="faint" />
          <Text tone="faint">Search RxPharmily</Text>
        </Pressable>
        <View className="flex-row justify-between web:md:hidden">
          <Shortcut label="RxRFQs" icon="file-document-outline" tone="rfq" href={RFQS} />
          <Shortcut label="Jobs" icon="briefcase-outline" tone="job" href={RFQS} />
          <Shortcut label="Donations" icon="hand-heart-outline" tone="donation" href={DONATIONS} />
          <Shortcut label="MediScope" icon="heart-search" tone="mediscope" href={RFQS} />
          <Shortcut label="RxLink" icon="pill" tone="link" href={RFQS} />
        </View>
        <MarketCard
          app="rfq"
          icon="hospital-building"
          title="Quarterly antibiotics restock"
          place="Ridgeview Pharmacy, East Legon"
          facts={[
            { icon: "pill", label: "12 items" },
            { icon: "clock-outline", label: "Tomorrow", isSoon: true },
          ]}
          age="2 h"
          href={"/preview/rfqs/record?id=RFQ-0240" as Href}
        />
        <MarketCard
          app="donation"
          title="Amoxicillin 500 mg caps"
          place="Volta Community Clinic, Ho"
          facts={[{ icon: "package-variant-closed", label: "40 boxes" }]}
          age="9 h"
          href={"/preview/donations?id=DON-0031" as Href}
        />
      </ScrollView>
    </Page>
  );
}

export function AppsPreview() {
  return (
    <Page isTab title="Apps" subtitle="Everything you can use">
      <ScrollView contentContainerClassName={TALL}>
        <Text kind="section" role="heading">
          Marketplace
        </Text>
        <AppGrid>
          <AppCard label="RxRFQs" icon="file-document-outline" tone="rfq" href={RFQS} />
          <AppCard label="MediScope" icon="heart-search" tone="mediscope" href={RFQS} />
          <AppCard label="Donations" icon="hand-heart-outline" tone="donation" href={DONATIONS} />
          <AppCard label="RxJobs" icon="briefcase-outline" tone="job" href={RFQS} />
          <AppCard label="RxAds" icon="bullhorn-outline" tone="ad" href={RFQS} />
          <AppCard label="RxChat" icon="chat-outline" tone="chat" href={RFQS} />
        </AppGrid>
        <Text kind="section" role="heading" className="pt-2">
          Tools
        </Text>
        <AppGrid>
          <AppCard label="RxLink" icon="pill" tone="link" href={RFQS} />
          <AppCard label="RxVitals" icon="heart-pulse" tone="red" href={RFQS} />
          <AppCard label="RxHelp" icon="lifebuoy" tone="chat" href={RFQS} />
          <AppCard label="Formulary" icon="clipboard-plus-outline" tone="amber" href={RFQS} />
          <AppCard label="Price Checker" icon="cash-check" tone="link" href={RFQS} />
        </AppGrid>
      </ScrollView>
    </Page>
  );
}

const NEXT = { system: "light", light: "dark", dark: "system" } as const;

export function AccountPreview() {
  const { person, links, onSignOut } = useFrame();
  const { themeMode, setThemeMode } = useThemeStore();
  return (
    <Page isTab title="Account" subtitle="Your profile, history and settings">
      <ScrollView contentContainerClassName={TALL}>
        <Card>
          <View className="flex-row items-center gap-3">
            <Avatar {...person} size={64} />
            <View className="min-w-0 flex-1">
              <Text kind="section">{person.name}</Text>
              <Text tone="quiet">Facility admin, {person.facility}</Text>
              <Verified label="Verified pharmacist" />
            </View>
          </View>
        </Card>
        <MenuGroup title="Profiles">
          <MenuRow icon="card-account-details-outline" label="My profile" href={links.profile} />
          <MenuRow icon="domain" label="My facilities" value="1" href={links.facilities} />
        </MenuGroup>
        <MenuGroup title="App">
          <MenuRow icon="bell-outline" label="Notifications" href={links.notices} />
          <MenuRow icon="theme-light-dark" label="Colours" value={themeMode} onPress={() => setThemeMode(NEXT[themeMode])} />
          <MenuRow icon="logout" label="Log out" isDanger onPress={onSignOut} />
        </MenuGroup>
      </ScrollView>
    </Page>
  );
}
