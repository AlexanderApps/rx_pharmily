import { Image } from "expo-image";
import { View } from "react-native";
import type { Media } from "@/features/media/media";
import { AppTile } from "@/shared/ui/app-label";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

/** The picture on top of an ad's card. An ad without one gets the app's own mark. */
export function Cover({ media }: { media: Media | null }) {
  return (
    <View className="h-[150px] items-center justify-center bg-sunken web:md:h-[118px]">
      {media?.type === "image" ? (
        <Image source={media.url} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={120} />
      ) : media ? (
        <>
          <Icon name="play-circle-outline" size={40} />
          <Text kind="small" tone="quiet">
            Video
          </Text>
        </>
      ) : (
        <AppTile app="ad" />
      )}
    </View>
  );
}
