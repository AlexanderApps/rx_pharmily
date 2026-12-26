import dayjs from "dayjs";
import { Pressable, View } from "react-native";
import { addMonths, isDayAllowed, isSameDay, isSameMonth, monthDays } from "@/shared/utils/calendar";
import { formatDate } from "@/shared/utils/format-date";
import { IconButton } from "./icon-button";
import { Text } from "./text";

const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export const dayId = (id: string, day: Date) => `${id}-${dayjs(day).format("YYYY-MM-DD")}`;

interface CalendarProps {
  id: string;
  value: Date | null;
  /** The day the arrow keys are on. Its month is the one shown. */
  active: Date;
  onActive: (day: Date) => void;
  onChoose: (day: Date) => void;
  min?: Date;
  max?: Date;
}

export function Calendar({ id, value, active, onActive, onChoose, min, max }: CalendarProps) {
  const days = monthDays(active);
  const today = new Date();
  return (
    <View nativeID={id} className="px-4 pb-2 web:md:p-3">
      <View className="flex-row items-center pb-1">
        <Text kind="strong" aria-live="polite" className="mr-auto pl-2">
          {dayjs(active).format("MMMM YYYY")}
        </Text>
        <IconButton icon="chevron-left" label="Month before" onPress={() => onActive(addMonths(active, -1))} />
        <IconButton icon="chevron-right" label="Next month" onPress={() => onActive(addMonths(active, 1))} />
      </View>
      <View className="flex-row" aria-hidden>
        {WEEK.map((name) => (
          <Text key={name} kind="small" tone="faint" className="flex-1 py-1 text-center">
            {name}
          </Text>
        ))}
      </View>
      <View className="flex-row flex-wrap">
        {days.map((day) => {
          const isChosen = isSameDay(day, value);
          const isAllowed = isDayAllowed(day, min, max);
          const isActive = isSameDay(day, active);
          const tone = isChosen
            ? "onPrimary"
            : !isAllowed
              ? "faint"
              : isSameDay(day, today)
                ? "primary"
                : isSameMonth(day, active)
                  ? "text"
                  : "faint";
          return (
            <View key={dayId(id, day)} className="w-[14.28%] items-center p-px">
              <Pressable
                nativeID={dayId(id, day)}
                role="button"
                aria-label={formatDate(day)}
                aria-selected={isChosen}
                aria-disabled={!isAllowed}
                disabled={!isAllowed}
                onPress={() => onChoose(day)}
                className={`h-11 w-full items-center justify-center rounded-lg web:md:h-9 ${isChosen ? "bg-primary" : isActive ? "bg-sunken" : "hover:bg-sunken active:bg-press"}`}
              >
                <Text
                  tone={tone}
                  className={`tabular-nums ${isChosen || isSameDay(day, today) ? "font-semibold" : ""} ${isAllowed ? "" : "opacity-50"}`}
                >
                  {day.getDate()}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}
