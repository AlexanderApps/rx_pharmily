import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/ui/button";
import { DateField } from "@/shared/ui/date-field";
import { Sheet } from "@/shared/ui/sheet";
import { formatDateTime } from "@/shared/utils/format-date";
import { extendDeadline, rxRfqKeys, type RxRfqRecord } from "./api";

const DAY = 24 * 60 * 60 * 1000;
const STEPS = [
  { label: "1 day", days: 1 },
  { label: "3 days", days: 3 },
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
];

/** The question and the saving. `sheet` has to be on the page for `ask` to show anything. */
export function useExtendDeadline(request: RxRfqRecord | undefined): { ask: () => void; sheet: ReactNode } {
  const client = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  return {
    ask: () => setIsOpen(true),
    sheet:
      request && isOpen ? (
        <ExtendDeadline
          deadline={request.deadline}
          isOpen
          onClose={() => setIsOpen(false)}
          onExtend={async (deadline) => {
            await extendDeadline(request, deadline);
            await client.invalidateQueries({ queryKey: rxRfqKeys.all });
          }}
        />
      ) : null,
  };
}

interface ExtendDeadlineProps {
  deadline: string;
  isOpen: boolean;
  onClose: () => void;
  onExtend: (deadline: Date) => Promise<void>;
}

/** Later than the deadline was, and later than now when it has already passed. */
function ExtendDeadline({ deadline, isOpen, onClose, onExtend }: ExtendDeadlineProps) {
  const [chosen, setChosen] = useState<Date | null>(null);
  const [now] = useState(() => Date.now());
  const from = Math.max(new Date(deadline).getTime(), now);
  const isLater = !!chosen && chosen.getTime() > from;

  const extend = async () => {
    if (!chosen) return;
    try {
      await onExtend(chosen);
      onClose();
      toast.success(`Quotes can be sent until ${formatDateTime(chosen)}`);
    } catch (error) {
      toast.error(toAppError(error).message);
    }
  };

  return (
    <Sheet
      title="Extend deadline"
      note="Suppliers who already quoted keep their quotes."
      isOpen={isOpen}
      onClose={onClose}
      footer={
        <>
          <Button kind="outline" isWide="phone" label="Cancel" onPress={onClose} />
          <Button isWide="phone" label="Extend" busyLabel="Extending" isDisabled={!isLater} onPress={extend} />
        </>
      }
    >
      <View className="gap-4 px-5 pb-1 pt-2">
        <View className="flex-row flex-wrap gap-2">
          {STEPS.map(({ label, days }) => (
            <Button key={days} kind="tint" label={label} onPress={() => setChosen(new Date(from + days * DAY))} />
          ))}
        </View>
        <DateField
          label="New deadline"
          value={chosen}
          onChange={setChosen}
          min={new Date(from)}
          hasTime
          error={chosen && !isLater ? "Choose a later time." : undefined}
        />
      </View>
    </Sheet>
  );
}
