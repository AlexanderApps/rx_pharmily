import { Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Page } from "@/shared/layout/page";
import type { PageAction } from "@/shared/layout/page-info";
import { useLayout } from "@/shared/layout/use-layout";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { webProps } from "@/shared/ui/web-props";
import { SETTINGS, type SettingsPlace } from "./places";

interface SettingsPageProps {
  at: SettingsPlace["id"];
  title: string;
  /** What the page is for, under its title on a PC. */
  note: string;
  /** Under the title on a phone, when people need it there too. */
  phoneNote?: string;
  actions?: PageAction[];
  /** At the end of the title's line on a PC, and after everything else on a phone. */
  headAction?: ReactNode;
  children: ReactNode;
  /** Beside the rest on a PC, under it everywhere else. */
  aside?: ReactNode;
}

/** The pages about the person and the app. A PC has all of them on the left, a phone a page that lists them. */
export function SettingsPage({ at, title, note, phoneNote, actions, headAction, children, aside }: SettingsPageProps) {
  const layout = useLayout();
  if (layout === "phone") {
    return (
      <Page title={title} subtitle={phoneNote} back={{ label: "Settings", href: "/settings" }} actions={actions}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-6 p-4 pb-8">
          {children}
          {aside}
          {headAction}
        </ScrollView>
      </Page>
    );
  }
  const isBeside = layout !== "tablet";
  return (
    <Page title="Settings" actions={actions}>
      <View className="flex-1 flex-row">
        <SettingsNav at={at} />
        <ScrollView keyboardShouldPersistTaps="handled" className="flex-1" contentContainerClassName="p-6 pt-5">
          <View className="w-full max-w-[1000px] gap-4">
            <View className="flex-row items-center gap-4">
              <View className="min-w-0 flex-1">
                <Text role="heading" aria-level={2} className="!text-[20px] font-semibold !leading-7">
                  {title}
                </Text>
                <Text tone="faint">{note}</Text>
              </View>
              {headAction}
            </View>
            <View className={`gap-4 ${isBeside ? "flex-row items-start" : ""}`}>
              <View className={`gap-4 ${isBeside ? "min-w-0 flex-1" : ""}`}>{children}</View>
              {aside ? <View className={`gap-4 ${isBeside ? "w-[280px]" : ""}`}>{aside}</View> : null}
            </View>
          </View>
        </ScrollView>
      </View>
    </Page>
  );
}

export function SettingsNav({ at }: { at: SettingsPlace["id"] }) {
  return (
    <View role="navigation" aria-label="Settings" className="w-[220px] border-r border-line bg-surface">
      <ScrollView contentContainerClassName="px-3 pb-3">
        {SETTINGS.map(({ label, places }) => (
          <View key={label} role="group" aria-label={label} className="gap-0.5">
            <Text kind="small" tone="faint" className="px-3 pb-1.5 pt-4 font-medium">
              {label}
            </Text>
            {places.map(({ id, icon, label: name, href }) => {
              const isHere = id === at;
              return (
                // In place of this page, so that one with unsaved changes asks first.
                <Link key={id} href={href} replace asChild>
                  <Pressable
                    role="link"
                    className={`h-[38px] flex-row items-center gap-3 rounded-lg px-3 ${isHere ? "bg-tint" : "hover:bg-sunken active:bg-press"}`}
                    {...webProps({ "aria-current": isHere ? "page" : undefined })}
                  >
                    <Icon name={icon} size={18} tone={isHere ? "onTint" : "quiet"} />
                    <Text tone={isHere ? "onTint" : "quiet"} className={isHere ? "font-semibold" : "font-medium"}>
                      {name}
                    </Text>
                  </Pressable>
                </Link>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
