import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pressable, View } from "react-native";
import { useMe } from "@/features/auth/me";
import { toast } from "@/shared/hooks/use-toast";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { adKeys, afterReaction, react, useMyReaction, type Ad } from "./api";
import type { ReactionType } from "./types/ads.types";

const LOOK = {
  like: { word: "Useful", off: "thumb-up-outline", on: "thumb-up" },
  dislike: { word: "Not useful", off: "thumb-down-outline", on: "thumb-down" },
} as const;

export function Reactions({ ad, isLocked }: { ad: Ad; isLocked: boolean }) {
  const { id: userId } = useMe();
  const client = useQueryClient();
  const { data: mine = null } = useMyReaction(ad.id, userId);
  const adKey = adKeys.one(ad.id);
  const mineKey = adKeys.reaction(ad.id, userId);

  const change = useMutation({
    mutationFn: (pressed: ReactionType) => react(ad.id, pressed),
    onMutate: async (pressed) => {
      await Promise.all([client.cancelQueries({ queryKey: adKey }), client.cancelQueries({ queryKey: mineKey })]);
      const next = afterReaction(ad, mine, pressed);
      client.setQueryData<Ad>(adKey, (old) => old && { ...old, likes: next.likes, dislikes: next.dislikes });
      client.setQueryData(mineKey, next.mine);
    },
    onError: () => toast.error("That wasn't saved. Please try again."),
    // Others press them too, so the real counts come from the server.
    onSettled: () =>
      Promise.all([client.invalidateQueries({ queryKey: adKey }), client.invalidateQueries({ queryKey: mineKey })]),
  });

  return (
    <View className="flex-row gap-2">
      {(["like", "dislike"] as const).map((kind) => {
        const { word, off, on } = LOOK[kind];
        const isOn = mine === kind;
        const count = kind === "like" ? ad.likes : ad.dislikes;
        return (
          <Pressable
            key={kind}
            role="button"
            aria-label={`${word}, ${count}`}
            aria-pressed={isOn}
            disabled={isLocked || change.isPending}
            onPress={() => change.mutate(kind)}
            className={`min-h-11 flex-row items-center gap-2 rounded-full border px-3.5 web:md:min-h-9 ${isOn ? "border-primary bg-tint" : "border-strong"} ${isLocked ? "" : "hover:bg-sunken active:bg-press"}`}
          >
            <Icon name={isOn ? on : off} size={18} tone={isOn ? "onTint" : "quiet"} />
            <Text kind="button" tone={isOn ? "onTint" : "quiet"} className="tabular-nums">
              {count}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
