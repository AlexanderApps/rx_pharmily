import { useState } from "react";
import { ChipChoice } from "@/shared/ui/chip-choice";
import { Text } from "@/shared/ui/text";
import { TextField } from "@/shared/ui/text-field";
import { formatDate, formatTime } from "@/shared/utils/format-date";
import { ReasonSheet } from "../reason-sheet";
import { restrictAccount, type AccountCase } from "./api";

type Length = "1" | "3" | "7" | "30" | "other";

const LENGTHS: { value: Length; label: string }[] = [
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "other", label: "Other" },
];

const MOST = 365;
const DAY = 24 * 60 * 60_000;

const daysText = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

/** For how long, and why. */
export function SuspendSheet({ account, onClose }: { account: AccountCase; onClose: () => void }) {
  const [now] = useState(() => Date.now());
  const [length, setLength] = useState<Length>("7");
  const [typed, setTyped] = useState("14");
  const other = Number(typed);
  const isRight = length !== "other" || (Number.isInteger(other) && other > 0 && other <= MOST);
  const days = length === "other" ? other : Number(length);
  const until = isRight ? new Date(now + days * DAY) : null;
  return (
    <ReasonSheet
      title={`Suspend ${account.name}`}
      note={
        account.type === "user"
          ? "They can’t use the app until then. After that it opens by itself."
          : "Nobody can post or answer for it until then. After that it opens by itself."
      }
      label="Why? They read this."
      button={isRight ? `Suspend for ${daysText(days)}` : "Suspend"}
      canSave={isRight}
      save={(reason) => restrictAccount(account, "suspend", reason, days)}
      said={`${account.name} is suspended for ${daysText(days)}`}
      onClose={onClose}
    >
      <ChipChoice label="For how long?" options={LENGTHS} value={length} onChange={setLength} />
      {length === "other" ? (
        <TextField
          label="How many days"
          value={typed}
          onChange={setTyped}
          error={isRight ? undefined : `Type a whole number up to ${MOST}.`}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={3}
        />
      ) : null}
      {until ? (
        <Text kind="help" tone="faint">
          Until {formatDate(until)}, {formatTime(until)}
        </Text>
      ) : null}
    </ReasonSheet>
  );
}
