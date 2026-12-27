import { Image } from "expo-image";
import { Link, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View, type PointerEvent } from "react-native";
import { Cover } from "@/features/ads/cover";
import { useLiveAds, type LiveAd } from "@/features/ads/live-ads";
import { AD_CATEGORIES } from "@/features/ads/plans";
import { AppTile } from "@/shared/ui/app-label";
import { Icon } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { webProps } from "@/shared/ui/web-props";
import { SLIDE, useTurns } from "./use-turns";

const NARROWEST = 240;
const FULL_WIDTH = 300;
/** Passing over a card on the way to something else doesn't open it. */
const OPENS_AFTER = 150;

const hrefOf = (ad: LiveAd) => `/ads/record?id=${ad.id}` as Href;

/** The live ads across the top of a PC, taking turns. Nothing at all when there are none. */
export function AdsBar() {
  const { ads, isLoading } = useLiveAds();
  if (ads.length) return <Bar ads={ads} />;
  return isLoading ? <View className="h-[66px] rounded-xl border border-line bg-surface" /> : null;
}

function Bar({ ads }: { ads: LiveAd[] }) {
  const [width, setWidth] = useState(0);
  const [isOver, setIsOver] = useState(false);
  /** The mouse is on its card, but not yet for long. */
  const [aimed, setAimed] = useState<string>();
  /** The one that shows its full card. */
  const [open, setOpen] = useState<string>();

  const room = Math.max(1, Math.floor(width / NARROWEST));
  const isTurning = !!width && ads.length > room;
  const places = Math.min(room, ads.length);
  const { at, isSliding, isPaused, next, togglePause } = useTurns({ isOn: isTurning, isHeld: isOver || !!open });

  // One more than fits, so it is there already when it slides in.
  const shown = Array.from({ length: isTurning ? places + 1 : places }, (_, place) => ads[(at + place) % ads.length]);
  const openPlace = isSliding ? -1 : shown.slice(0, places).findIndex(({ id }) => id === open);
  const cardWidth = width / places;

  useEffect(() => {
    if (!aimed) return;
    const timer = setTimeout(() => setOpen(aimed), OPENS_AFTER);
    return () => clearTimeout(timer);
  }, [aimed]);

  const close = () => {
    setAimed(undefined);
    setOpen(undefined);
  };
  // A finger that touches a card goes straight to the ad.
  const isMouse = (event: PointerEvent) => event.nativeEvent.pointerType === "mouse";

  return (
    <View
      role="region"
      aria-label="RxAds"
      className="z-10"
      onPointerEnter={(event) => setIsOver(isMouse(event))}
      onPointerLeave={() => {
        setIsOver(false);
        close();
      }}
      {...webProps({ onKeyDown: ({ key }) => key === "Escape" && close() })}
    >
      <View className="flex-row overflow-hidden rounded-xl border border-line bg-surface">
        <View className="w-[92px] justify-center border-r border-line pl-3.5" onPointerEnter={close}>
          <TextLink label="RxAds" href={"/ads" as Href} />
          {isTurning ? (
            <View className="-ml-2 -mt-1 -mb-1.5 flex-row">
              <IconButton icon={isPaused ? "play" : "pause"} label={isPaused ? "Let the ads move" : "Stop the ads"} onPress={togglePause} />
              <IconButton icon="chevron-right" label="Next ad" onPress={next} />
            </View>
          ) : null}
        </View>
        <View className="h-16 min-w-0 flex-1 overflow-hidden" onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
          <View
            className="h-16 flex-row"
            style={[{ transform: [{ translateX: isSliding ? -cardWidth : 0 }] }, isSliding ? SLIDING : null]}
          >
            {width
              ? shown.map((ad, place) => (
                  <View
                    key={ad.id}
                    style={{ width: cardWidth }}
                    aria-hidden={place >= places}
                    onPointerEnter={(event) => {
                      if (!isMouse(event)) return;
                      // Going from one card to the next, the full one follows at once.
                      if (open) setOpen(ad.id);
                      setAimed(ad.id);
                    }}
                    onFocus={() => setOpen(ad.id)}
                    onBlur={close}
                  >
                    <SmallCard ad={ad} isFirst={!place} isOut={place >= places} />
                  </View>
                ))
              : null}
          </View>
        </View>
      </View>
      {openPlace < 0 ? null : (
        <View
          className="absolute top-full pt-1.5"
          style={{ left: Math.min(93 + openPlace * cardWidth, 93 + width - FULL_WIDTH), width: FULL_WIDTH }}
        >
          <FullCard ad={shown[openPlace]} />
        </View>
      )}
    </View>
  );
}

// Only a browser understands it, and only a PC has the bar.
const SLIDING = { transitionProperty: "transform", transitionDuration: `${SLIDE}ms`, transitionTimingFunction: "ease-in-out" } as object;

function SmallCard({ ad, isFirst, isOut }: { ad: LiveAd; isFirst: boolean; isOut: boolean }) {
  return (
    <Link href={hrefOf(ad)} asChild>
      <Pressable
        role="link"
        aria-label={`${ad.title}. ${ad.advertiser}. ${ad.text}`}
        className={`h-16 flex-row items-center gap-3 px-3.5 hover:bg-sunken active:bg-press ${isFirst ? "" : "border-l border-line"}`}
        {...webProps({ tabIndex: isOut ? -1 : 0 })}
      >
        <SmallPicture ad={ad} />
        <View className="min-w-0 flex-1">
          <Text kind="strong" numberOfLines={1}>
            {ad.title}
          </Text>
          <Text kind="help" tone="faint" numberOfLines={1}>
            {ad.advertiser}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

function SmallPicture({ ad: { cover } }: { ad: LiveAd }) {
  if (!cover) return <AppTile app="ad" />;
  return (
    <View className="h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-sunken">
      {cover.type === "image" ? (
        <Image source={cover.url} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : (
        <Icon name="play-circle-outline" size={22} />
      )}
    </View>
  );
}

/** What someone sees while the mouse is on a small one. Screen readers have heard it all there. */
function FullCard({ ad }: { ad: LiveAd }) {
  return (
    <Link href={hrefOf(ad)} asChild>
      <Pressable aria-hidden className="overflow-hidden rounded-xl border border-line bg-surface shadow-pop" {...webProps({ tabIndex: -1 })}>
        {ad.cover ? <Cover media={ad.cover} /> : null}
        <View className="gap-1 p-3.5">
          <View className="min-h-5 flex-row items-center gap-1.5">
            <Text kind="help" tone="faint" numberOfLines={1} className="mr-auto shrink">
              {AD_CATEGORIES[ad.category]}
            </Text>
            {ad.isFeatured ? <Tag label="Featured" tone="blue" icon="star-outline" /> : null}
          </View>
          <Text kind="strong">{ad.title}</Text>
          <Text kind="help" tone="quiet" numberOfLines={5}>
            {ad.text}
          </Text>
          <Text kind="help" className="pt-1.5 font-medium">
            {ad.advertiser}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}
