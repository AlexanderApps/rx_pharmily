import { Pressable, View } from "react-native";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import type { Poll, Post } from "./api";
import { isPollOver, percentOf, pollNote, votesIn } from "./poll-result";
import { useReactions } from "./use-reactions";

/** The question and its choices. The result shows once this person has voted or it has closed. */
export function PollView({ post, poll }: { post: Post; poll: Poll }) {
  const { isLocked, choose } = useReactions(post);
  const isOver = isPollOver(poll);
  const hasResult = isOver || !!poll.mine;
  const all = votesIn(poll);
  return (
    <View className="gap-2">
      <Text kind="strong">{poll.question}</Text>
      {poll.choices.map(({ id, label, votes }) => {
        const isMine = poll.mine === id;
        const percent = percentOf(votes, all);
        return (
          <Pressable
            key={id}
            role="button"
            aria-label={hasResult ? `${label}, ${percent}%${isMine ? ", your vote" : ""}` : label}
            aria-pressed={isMine}
            aria-disabled={isOver || isLocked}
            disabled={isOver || isLocked || isMine}
            onPress={() => choose(id)}
            className={`min-h-11 flex-row items-center gap-1.5 overflow-hidden rounded-xl px-3 py-2 web:md:min-h-9 web:md:rounded-lg web:md:py-1 ${hasResult ? "bg-sunken" : "border border-strong bg-page hover:bg-sunken active:bg-press web:md:bg-surface"}`}
          >
            {hasResult ? <View className="absolute inset-y-0 left-0 bg-tintPress" style={{ width: `${percent}%` }} /> : null}
            <Text className={`shrink ${isMine ? "font-semibold" : hasResult ? "" : "font-medium"}`}>{label}</Text>
            {isMine ? <Icon name="check-circle" size={16} tone="onTint" /> : null}
            {hasResult ? (
              <Text kind="strong" className="ml-auto pl-2 tabular-nums">
                {percent}%
              </Text>
            ) : null}
          </Pressable>
        );
      })}
      <Text kind="help" tone="faint">
        {pollNote(poll)}
      </Text>
    </View>
  );
}
