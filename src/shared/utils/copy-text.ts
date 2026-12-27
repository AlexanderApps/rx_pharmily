import { Share } from "react-native";
import type { IconName } from "@/shared/ui/icon";

export const COPY: { icon: IconName; word: string } = { icon: "share-outline", word: "Copy or send" };

/** A phone copies from its own share sheet. */
export async function copyText(text: string): Promise<void> {
  await Share.share({ message: text }).catch(() => {});
}
