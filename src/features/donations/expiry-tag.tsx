import { Tag } from "@/shared/ui/tag";
import { shelfLeft } from "@/shared/utils/expiry";

/** "3 months left", red when it is nearly over. */
export function ExpiryTag({ date }: { date: string }) {
  const { label, tone } = shelfLeft(date);
  return <Tag label={label} tone={tone} icon="clock-outline" />;
}
