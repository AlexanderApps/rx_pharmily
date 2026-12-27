import { useQueryClient } from "@tanstack/react-query";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { refreshAdmin } from "./queues";

// The server's own words are for people here: that someone else was first, for example.
const FOR_PEOPLE = /(decided|closed) already|another organization already|any more\.$|isn't paid yet|are over\.$/;

/** Saves something an admin did, says so, and asks the server again. False when it wasn't saved. */
export function useAct() {
  const client = useQueryClient();
  return async (save: () => Promise<unknown>, said: string, onSaved?: () => void): Promise<boolean> => {
    try {
      await save();
    } catch (error) {
      const { message, detail } = toAppError(error);
      const isKnown = FOR_PEOPLE.test(detail);
      toast.error(isKnown ? detail : `Not saved. ${message}`);
      if (isKnown) await refreshAdmin(client);
      return false;
    }
    toast.success(said);
    onSaved?.();
    void refreshAdmin(client);
    return true;
  };
}
