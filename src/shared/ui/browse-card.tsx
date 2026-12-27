import type { ReactNode } from "react";
import { View } from "react-native";
import { AppTile, type AppName } from "./app-label";
import { Card } from "./card";
import type { IconName } from "./icon";
import type { TapProps } from "./tappable";
import { Text } from "./text";

interface BrowseCardProps extends TapProps {
  title: string;
  /** The number people look for: "65 boxes". */
  amount: string;
  tag?: ReactNode;
  /** Beside the tag on a PC. */
  tagNote?: string;
  place: string;
  /** The square in front, on phones. */
  app: AppName;
  icon?: IconName;
}

/** For looking through many things side by side, such as donations. A short row on phones. */
export function BrowseCard({ title, amount, tag, tagNote, place, app, icon, ...tap }: BrowseCardProps) {
  return (
    <Card {...tap} className="flex-row gap-3 p-3.5 web:md:flex-1 web:md:p-4">
      <View className="web:md:hidden">
        <AppTile app={app} icon={icon} />
      </View>
      <View className="min-w-0 flex-1">
        <Text
          kind="bare"
          numberOfLines={2}
          className="text-[16px] font-semibold leading-[22px] web:md:text-[15px] web:md:font-medium"
        >
          {title}
        </Text>
        <Text kind="help" tone="quiet" numberOfLines={1} className="web:md:hidden">
          {place}
        </Text>
        <View className="flex-row flex-wrap items-center gap-x-2.5 gap-y-1 pt-2 web:md:flex-col web:md:items-start web:md:pt-0.5">
          <Text kind="strong" className="web:md:!text-title web:md:!font-bold">
            {amount}
          </Text>
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
            {tag}
            {tagNote ? (
              <Text kind="help" tone="faint" className="hidden shrink-0 web:md:flex">
                {tagNote}
              </Text>
            ) : null}
          </View>
        </View>
        <View className="mt-auto hidden pt-2.5 web:md:flex">
          <View className="h-px bg-line" />
          <Text kind="help" tone="quiet" numberOfLines={2} className="pt-2.5">
            {place}
          </Text>
        </View>
      </View>
    </Card>
  );
}
