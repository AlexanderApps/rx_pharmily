import { useId, useRef, useState } from "react";
import { View } from "react-native";
import { addMinutes, atHour, isDayAllowed, isSameDay, moveDay, withTimeOf } from "@/shared/utils/calendar";
import { formatComingDate, formatDate, formatTime } from "@/shared/utils/format-date";
import { Button } from "./button";
import { Calendar, dayId } from "./calendar";
import { DropPanel } from "./drop-panel";
import { Field, type FieldText } from "./field";
import { FieldTrigger } from "./field-trigger";
import { IconButton } from "./icon-button";
import { Text } from "./text";
import type { WebKey } from "./web-props";

interface DateFieldProps extends FieldText {
  value: Date | null;
  onChange: (value: Date) => void;
  /** Also asks for a time, for a deadline. */
  hasTime?: boolean;
  min?: Date;
  max?: Date;
  placeholder?: string;
  /** Leaves the year out where it is plain, for two fields side by side on a phone. */
  isShort?: boolean;
  isLocked?: boolean;
}

const USUAL_HOURS = [9, 12, 17, 21];

export function DateField({
  value,
  onChange,
  hasTime = false,
  min,
  max,
  placeholder = "Choose a date",
  isShort = false,
  isLocked,
  ...text
}: DateFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const day = isShort ? formatComingDate : formatDate;
  const anchor = useRef<View>(null);
  const enter = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(() => value ?? new Date());

  const open = () => {
    const today = new Date();
    // A deadline chosen by day alone means the end of that working day.
    setActive(value ?? (hasTime ? atHour(isDayAllowed(today, min, max) ? today : (min ?? today), 17) : (min ?? today)));
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const choose = (day: Date) => {
    if (!isDayAllowed(day, min, max)) return;
    const next = hasTime ? withTimeOf(day, active) : day;
    setActive(next);
    onChange(next);
    if (!hasTime) close();
  };
  const chooseTime = (time: Date) => {
    if (!isSameDay(time, active)) return;
    setActive(time);
    onChange(time);
  };

  const onKey = (event: WebKey) => {
    const { key } = event;
    if (key === "Enter") {
      enter.current = true;
      return;
    }
    if (key === "Tab") return hasTime ? undefined : close();
    if (key === " ") {
      event.preventDefault();
      return isOpen ? choose(active) : open();
    }
    const next = moveDay(active, key);
    if (!next) return;
    event.preventDefault();
    if (isOpen) setActive(next);
    else open();
  };

  const onPress = () => {
    const byKey = enter.current;
    enter.current = false;
    if (!isOpen) open();
    else if (byKey) {
      choose(active);
      close();
    } else close();
  };

  return (
    <Field {...text} messageId={messageId}>
      <FieldTrigger
        ref={anchor}
        label={text.label}
        value={value ? `${day(value)}${hasTime ? `, ${formatTime(value)}` : ""}` : ""}
        placeholder={placeholder}
        icon="calendar-blank-outline"
        hint={text.error || text.help}
        hasError={!!text.error}
        isLocked={isLocked}
        isOpen={isOpen}
        panel="dialog"
        panelId={id}
        activeId={dayId(id, active)}
        messageId={text.error || text.help ? messageId : undefined}
        onPress={onPress}
        onKey={onKey}
      />
      <DropPanel title={text.label} isOpen={isOpen} onClose={close} anchor={anchor} minWidth={hasTime ? 340 : 300}>
        <Calendar id={id} value={value} active={active} onActive={setActive} onChoose={choose} min={min} max={max} />
        {hasTime ? (
          <View className="gap-3 border-t border-line px-5 pb-1 pt-3 web:md:px-3 web:md:pb-3">
            <View className="flex-row items-center">
              <Text kind="strong" className="mr-auto pl-2 web:md:pl-2">
                Time
              </Text>
              <IconButton icon="minus" label="Half an hour earlier" onPress={() => chooseTime(addMinutes(active, -30))} />
              <Text kind="strong" aria-live="polite" className="w-20 text-center tabular-nums">
                {formatTime(active)}
              </Text>
              <IconButton icon="plus" label="Half an hour later" onPress={() => chooseTime(addMinutes(active, 30))} />
            </View>
            <View className="flex-row gap-1.5">
              {USUAL_HOURS.map((hour) => (
                <Button
                  key={hour}
                  kind="plain"
                  isWide
                  label={formatTime(atHour(active, hour))}
                  onPress={() => chooseTime(atHour(active, hour))}
                />
              ))}
            </View>
            <Button
              label="Done"
              onPress={() => {
                if (!value) choose(active);
                close();
              }}
            />
          </View>
        ) : null}
      </DropPanel>
    </Field>
  );
}
