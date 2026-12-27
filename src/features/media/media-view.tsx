import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Sheet } from "@/shared/ui/sheet";
import { Text } from "@/shared/ui/text";
import type { Media } from "./media";

/** One photo in full, or the video, for a sheet of its own. */
export const WholeMedia = ({ media, alt }: { media: Media; alt: string }) =>
  media.type === "video" ? (
    <Video url={media.url} />
  ) : (
    <Image source={media.url} style={{ width: "100%", height: 420 }} contentFit="contain" alt={alt} />
  );

/** All of it. The first photo is large, and a tap shows one whole. */
export function MediaView({ media, title }: { media: Media[]; title: string }) {
  const [shown, setShown] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const current = media[Math.min(shown, media.length - 1)];
  if (!current) return null;
  if (current.type === "video") return <Video url={current.url} />;
  const nameOf = (index: number) => `Photo ${index + 1} of ${media.length}`;
  return (
    <View className="gap-2">
      <Pressable
        role="button"
        aria-label={`See the whole photo. ${nameOf(shown)}`}
        onPress={() => setIsOpen(true)}
        className="overflow-hidden rounded-2xl bg-sunken active:opacity-80 web:md:rounded-xl"
      >
        <Image source={current.url} style={{ width: "100%", height: 190 }} contentFit="cover" transition={120} />
      </Pressable>
      {media.length > 1 ? (
        <View className="flex-row flex-wrap gap-2">
          {media.map((one, index) => (
            <Pressable
              key={one.id}
              role="button"
              aria-label={nameOf(index)}
              aria-pressed={index === shown}
              onPress={() => setShown(index)}
              className={`overflow-hidden rounded-lg border-2 ${index === shown ? "border-primary" : "border-line"}`}
            >
              <Image source={one.url} style={{ width: 44, height: 44 }} contentFit="cover" />
            </Pressable>
          ))}
        </View>
      ) : null}
      <Sheet title={title} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <View className="gap-2 px-5 pt-1">
          <WholeMedia media={current} alt={nameOf(shown)} />
          {media.length > 1 ? (
            <Text kind="help" tone="faint" className="text-center">
              {nameOf(shown)}
            </Text>
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}

function Video({ url }: { url: string }) {
  const player = useVideoPlayer(url);
  return (
    <View className="overflow-hidden rounded-2xl bg-sunken web:md:rounded-xl">
      <VideoView player={player} style={{ width: "100%", height: 190 }} nativeControls contentFit="contain" />
    </View>
  );
}
