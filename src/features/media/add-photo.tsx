import { useState } from "react";
import { ActivityIndicator, Pressable } from "react-native";
import { pickMedia, type StoreFile } from "./pick-media";
import { useTheme } from "@/shared/theme/use-theme";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { usePress } from "@/shared/ui/use-press";

/** One photo at a time, stored as soon as it is chosen. */
export function AddPhoto({ label, store }: { label: string; store: StoreFile }) {
  const { colors } = useTheme();
  const [isAdding, setIsAdding] = useState(false);
  const { press } = usePress(async () => {
    try {
      await pickMedia({ type: "image", room: 1, store, onStart: () => setIsAdding(true), onStored: () => {} });
    } finally {
      setIsAdding(false);
    }
  });
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-busy={isAdding}
      disabled={isAdding}
      onPress={press}
      className="min-h-[88px] items-center justify-center gap-1.5 rounded-2xl border border-dashed border-strong bg-card px-4 hover:bg-sunken active:bg-press web:md:rounded-[10px] web:md:bg-page"
    >
      {isAdding ? <ActivityIndicator size={24} color={colors.quiet} /> : <Icon name="camera-plus-outline" size={24} />}
      <Text kind="button" tone="quiet" className="text-center">
        {isAdding ? "Adding the photo" : label}
      </Text>
    </Pressable>
  );
}
