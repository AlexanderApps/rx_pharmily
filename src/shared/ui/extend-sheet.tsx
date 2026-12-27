import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { formatDateTime } from "@/shared/utils/format-date";
import { Button } from "./button";
import { DateField } from "./date-field";
import { Sheet } from "./sheet";

const DAY = 24 * 60 * 60 * 1000;
const STEPS = [
  { label: "1 day", days: 1 },
  { label: "3 days", days: 3 },
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
];

interface ExtendOptions {
  deadline: string | undefined;
  /** What stays as it is, under the title. */
  note: string;
  /** Said when it worked, before the new time: "Quotes can be sent until". */
  done: string;
  onExtend: (deadline: Date) => Promise<void>;
}

/** The question and the saving. `sheet` has to be on the page for `ask` to show anything. */
export function useExtendSheet(options: ExtendOptions): { ask: () => void; sheet: ReactNode } {
  const [isOpen, setIsOpen] = useState(false);
  const { deadline } = options;
  return {
    ask: () => setIsOpen(true),
    sheet: isOpen && deadline ? <ExtendSheet {...options} deadline={deadline} onClose={() => setIsOpen(false)} /> : null,
  };
}

/** Later than the deadline was, and later than now when it has already passed. */
function ExtendSheet({ deadline, note, done, onExtend, onClose }: ExtendOptions & { deadline: string; onClose: () => void }) {
  const [chosen, setChosen] = useState<Date | null>(null);
  const [now] = useState(() => Date.now());
  const from = Math.max(new Date(deadline).getTime(), now);
  const isLater = !!chosen && chosen.getTime() > from;

  const extend = async () => {
    if (!chosen) return;
    try {
      await onExtend(chosen);
      onClose();
      toast.success(`${done} ${formatDateTime(chosen)}`);
    } catch (error) {
      toast.error(toAppError(error).message);
    }
  };

  return (
    <Sheet
      title="Extend deadline"
      note={note}
      isOpen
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
