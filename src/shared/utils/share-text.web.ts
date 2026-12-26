import { toast } from "@/shared/hooks/use-toast";

/** Copies the address of the page, which opens the same record for anyone who may see it. */
export async function shareText(_title: string, _lines: string[]): Promise<void> {
  try {
    await navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied");
  } catch {
    toast.error("The link could not be copied");
  }
}
