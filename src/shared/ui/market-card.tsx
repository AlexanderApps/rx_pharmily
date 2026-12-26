import { View } from "react-native";
import { AppLabel, AppTile, type AppName } from "./app-label";
import { Card } from "./card";
import { Facts, type FactProps } from "./fact";
import type { IconName } from "./icon";
import type { TapProps } from "./tappable";
import { Text } from "./text";

interface MarketCardProps extends TapProps {
  app: AppName;
  /** Instead of the app's own icon, such as a hospital for a hospital's request. */
  icon?: IconName;
  title: string;
  place: string;
  facts: FactProps[];
  /** "2 h" */
  age: string;
}

/** One thing in the mixed feed on a phone, with its app's label on the edge. */
export function MarketCard({ app, icon, title, place, facts, age, ...tap }: MarketCardProps) {
  return (
    <View className="pt-2.5">
      <Card {...tap} className="flex-row gap-3 p-3.5 pt-5">
        <AppTile app={app} icon={icon} />
        <View className="min-w-0 flex-1">
          <Text kind="bare" className="text-[16px] web:md:text-body-pc font-semibold leading-[22px]" numberOfLines={2}>
            {title}
          </Text>
          <Text kind="help" tone="quiet" numberOfLines={1}>
            {place}
          </Text>
          <View className="flex-row items-end gap-2 pt-2">
            <View className="min-w-0 flex-1">
              <Facts facts={facts} />
            </View>
            <Text kind="help" tone="faint">
              {age}
            </Text>
          </View>
        </View>
      </Card>
      <View className="pointer-events-none absolute left-3.5 top-0">
        <AppLabel app={app} />
      </View>
    </View>
  );
}
