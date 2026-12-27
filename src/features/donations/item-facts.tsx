import { View } from "react-native";
import { Tag } from "@/shared/ui/tag";
import { Text } from "@/shared/ui/text";
import { amountText } from "@/shared/utils/amount";
import { formatExpiry } from "@/shared/utils/expiry";
import type { Item } from "./api";
import { ExpiryTag } from "./expiry-tag";

/** How much is left, until when it is good, and the batch. */
export function ItemFacts({ item }: { item: Item }) {
  return (
    <View className="gap-1.5">
      <Text kind="help" tone="quiet">
        {[`${amountText(item.quantity, item.unit)} left`, `expires ${formatExpiry(item.expires)}`, item.batch ? `batch ${item.batch}` : null]
          .filter(Boolean)
          .join(", ")}
      </Text>
      <View className="flex-row flex-wrap gap-1.5">
        <ExpiryTag date={item.expires} />
        {item.isChecked ? null : <Tag label="Needs review" tone="amber" icon="alert-circle-outline" />}
      </View>
    </View>
  );
}
