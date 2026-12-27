import type { ReactNode } from "react";
import { View } from "react-native";
import { Card } from "@/shared/ui/card";
import type { TapProps } from "@/shared/ui/tappable";
import { Text } from "@/shared/ui/text";
import type { AdListItem } from "./api";
import { Cover } from "./media-view";
import { AD_CATEGORIES } from "./plans";

interface AdCardProps extends TapProps {
  ad: AdListItem;
  tag?: ReactNode;
  /** Who it is from, or what was bought. */
  note: string;
  /** For one's own: what it waits for, or how it is doing. */
  foot?: string;
}

export function AdCard({ ad, tag, note, foot, ...tap }: AdCardProps) {
  return (
    <Card {...tap} className="overflow-hidden web:md:flex-1">
      <Cover media={ad.cover} />
      <View className="flex-1 gap-1 p-3.5">
        <View className="min-h-5 flex-row items-center gap-1.5">
          <Text kind="help" tone="faint" numberOfLines={1} className="mr-auto shrink">
            {AD_CATEGORIES[ad.category]}
          </Text>
          {tag}
        </View>
        <Text kind="bare" numberOfLines={2} className="text-[16px] font-semibold leading-[22px] web:md:text-[15px] web:md:leading-5">
          {ad.title}
        </Text>
        <Text kind="help" tone="quiet" numberOfLines={1}>
          {note}
        </Text>
        {foot ? (
          <Text kind="help" tone="quiet" numberOfLines={2} className="mt-auto pt-1.5">
            {foot}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
