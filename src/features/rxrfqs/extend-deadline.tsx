import { useQueryClient } from "@tanstack/react-query";
import { useExtendSheet } from "@/shared/ui/extend-sheet";
import { extendDeadline, rxRfqKeys, type RxRfqRecord } from "./api";

export function useExtendDeadline(request: RxRfqRecord | undefined) {
  const client = useQueryClient();
  return useExtendSheet({
    deadline: request?.deadline,
    note: "Suppliers who already quoted keep their quotes.",
    done: "Quotes can be sent until",
    onExtend: async (deadline) => {
      if (!request) return;
      await extendDeadline(request, deadline);
      await client.invalidateQueries({ queryKey: rxRfqKeys.all });
    },
  });
}
