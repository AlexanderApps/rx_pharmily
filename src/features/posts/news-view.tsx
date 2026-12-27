import { Image } from "expo-image";
import { Linking, Pressable, View } from "react-native";
import { toast } from "@/shared/hooks/use-toast";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import type { News } from "./api";

const siteOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0];

/** An article somewhere else, with its headline and what it says in short. */
export function NewsView({ news }: { news: News }) {
  const { title, summary, imageUrl, url } = news;
  const open = () =>
    url &&
    Linking.openURL(url).catch(() => {
      toast.error("The article could not be opened");
    });
  return (
    <Pressable
      role="link"
      aria-label={url ? `${title}. Opens ${siteOf(url)}` : title}
      disabled={!url}
      onPress={open}
      className="flex-row gap-3 rounded-xl border border-line bg-page p-3 hover:border-faint active:bg-sunken web:md:bg-surface"
    >
      <View className="h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-lg bg-adTint">
        {imageUrl ? (
          <Image source={imageUrl} style={{ width: 72, height: 72 }} contentFit="cover" transition={120} />
        ) : (
          <Icon name="newspaper-variant-outline" size={32} tone="ad" />
        )}
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text kind="strong" numberOfLines={2}>
          {title}
        </Text>
        <Text kind="help" tone="quiet" numberOfLines={3}>
          {summary}
        </Text>
        {url ? (
          <View className="flex-row items-center gap-1 pt-0.5">
            <Icon name="open-in-new" size={14} tone="primary" />
            <Text kind="help" tone="primary" numberOfLines={1} className="shrink font-semibold">
              {siteOf(url)}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
