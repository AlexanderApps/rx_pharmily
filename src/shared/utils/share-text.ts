import { Share } from "react-native";

/** Opens the phone's own share sheet. */
export async function shareText(title: string, lines: string[]): Promise<void> {
  await Share.share({ title, message: [title, ...lines].join("\n") }).catch(() => {});
}
