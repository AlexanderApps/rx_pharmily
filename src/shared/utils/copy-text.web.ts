import { toast } from "@/shared/hooks/use-toast";
import type { IconName } from "@/shared/ui/icon";

export const COPY: { icon: IconName; word: string } = { icon: "content-copy", word: "Copy" };

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`Copied ${text}`);
  } catch {
    toast.error("It could not be copied");
  }
}
