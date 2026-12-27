import { ActivityIndicator, View } from "react-native";
import type { PagedList } from "@/shared/hooks/use-paged-list";
import { useTheme } from "@/shared/theme/use-theme";
import { Button } from "./button";
import { Text } from "./text";

interface ListEndProps {
  list: Pick<PagedList<unknown>, "hasMore" | "isLoadingMore" | "moreError" | "retryMore">;
  /** How many are shown. */
  count: number;
}

/** What stands under the last row: more is coming, it failed, or that was all. */
export function ListEnd({ list, count }: ListEndProps) {
  const { colors } = useTheme();
  if (list.moreError) {
    return (
      <View className="items-center gap-2 px-4 py-4">
        <Text role="alert" className="text-center">
          {list.moreError.message}
        </Text>
        <Button kind="outline" label="Try again" onPress={list.retryMore} />
      </View>
    );
  }
  if (list.isLoadingMore) {
    return (
      <View className="items-center py-5">
        <ActivityIndicator color={colors.primary} aria-label="Loading more" />
      </View>
    );
  }
  if (list.hasMore) {
    return (
      <View className="items-center py-3">
        <Button kind="plain" label="Show more" onPress={list.retryMore} />
      </View>
    );
  }
  return (
    <Text kind="help" tone="faint" className="py-4 text-center">
      {count === 1 ? "1 in all" : `${count.toLocaleString("en")} in all`}
    </Text>
  );
}
