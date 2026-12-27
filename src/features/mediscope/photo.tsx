import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Sheet } from "@/shared/ui/sheet";

/** The photo of the pack. Tapping it shows all of it. */
export function Photo({ url, product }: { url: string; product: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Pressable
        role="button"
        aria-label={`See the photo of ${product}`}
        onPress={() => setIsOpen(true)}
        className="self-start overflow-hidden rounded-xl border border-line active:opacity-80"
      >
        <Image source={url} style={{ width: 132, height: 132 }} contentFit="cover" transition={120} />
      </Pressable>
      <Sheet title={product} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <View className="px-5 pt-1">
          <Image source={url} style={{ width: "100%", height: 420 }} contentFit="contain" alt={`Photo of ${product}`} />
        </View>
      </Sheet>
    </>
  );
}
