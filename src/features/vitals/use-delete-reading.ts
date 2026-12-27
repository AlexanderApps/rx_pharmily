import { useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import { whenInText } from "@/shared/utils/format-date";
import { deleteReading, refreshVitals } from "./api";
import { fullText, type Reading } from "./kinds";

/** Asks first. True once it is gone. */
export function useDeleteReading(): (reading: Reading) => Promise<boolean> {
  const { id: userId } = useMe();
  const client = useQueryClient();
  return async (reading) => {
    const hasBoth = reading.type === "blood_pressure" && reading.unit === "a minute";
    const isSure = await confirm({
      title: "Delete this reading?",
      message: `${fullText(reading)}, ${whenInText(reading.at)}.${hasBoth ? " The blood pressure that came with it goes too." : ""} You can't get it back.`,
      confirmLabel: "Delete reading",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!isSure) return false;
    try {
      await deleteReading(reading.id);
    } catch (error) {
      toast.error(`Not deleted. ${toAppError(error).message}`);
      return false;
    }
    await refreshVitals(client, userId);
    toast.success("The reading is deleted");
    return true;
  };
}
