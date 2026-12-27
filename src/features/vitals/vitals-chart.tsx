import { useState } from "react";
import { Platform, Pressable, View, type PointerEvent } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import { useLayout } from "@/shared/layout/use-layout";
import { useTheme } from "@/shared/theme/use-theme";
import { Text } from "@/shared/ui/text";
import { formatShortDate, whenLabel } from "@/shared/utils/format-date";
import { nearest, roundTicks, spread } from "./chart-scale";
import { fullText, inUnit, type Reading } from "./kinds";

const LEFT = 40;
const SIDE = 8;
const TOP = 10;
/** Closer together than this the dots would run into one line. */
const ROOM_FOR_DOT = 12;
const LINES = ["primary", "faint"] as const;

interface VitalsChartProps {
  title: string;
  /** Newest first. */
  readings: Reading[];
  /** What each line is, when there are two. */
  names: string[];
}

/** Where a tap was. A browser has its own name for it. */
const placeOf = (event: { locationX: number; offsetX?: number }) => (Platform.OS === "web" ? (event.offsetX ?? 0) : event.locationX);

/** The readings over time, in the unit of the last one. It has no marks for what is good or bad. */
export function VitalsChart({ title, readings, names }: VitalsChartProps) {
  const { colors } = useTheme();
  const isPhone = useLayout() === "phone";
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState<number | null>(null);
  const height = isPhone ? 170 : 226;

  const inOrder = [...readings].reverse();
  const unit = readings[0].unit;
  const lines = names.map((_, line) => inOrder.map((reading) => inUnit(reading.values[line], reading.unit, unit)));
  // There is no more than all of it.
  const ticks = roundTicks(lines.flat()).filter((tick) => unit !== "%" || tick <= 100);
  const [bottom, top] = [ticks[0], ticks[ticks.length - 1]];
  const moments = inOrder.map((reading) => new Date(reading.at).getTime());
  const [first, last] = [moments[0], moments[moments.length - 1]];

  const room = Math.max(width - LEFT - SIDE * 2, 0);
  const xOf = (moment: number) => LEFT + SIDE + (first === last ? room / 2 : ((moment - first) / (last - first)) * room);
  const yOf = (value: number) => TOP + ((top - value) / (top - bottom)) * (height - TOP * 2);
  const places = moments.map(xOf);
  const hasDots = room / Math.max(places.length - 1, 1) >= ROOM_FOR_DOT;
  const days = spread(first, last, isPhone ? 3 : 4)
    .map((moment) => ({ x: xOf(moment), label: formatShortDate(new Date(moment)) }))
    .filter(({ label }, index, all) => index === 0 || label !== all[index - 1].label);

  const point = (x: number) => setShown(nearest(places, x));
  const current = shown === null ? undefined : inOrder[shown];
  const seen = shown === null ? 0 : places[shown];
  const isOnRight = seen > width / 2;
  const hover =
    Platform.OS === "web"
      ? { onPointerMove: (event: PointerEvent) => point(event.nativeEvent.offsetX), onPointerLeave: () => setShown(null) }
      : {};

  return (
    <View
      accessible
      role="img"
      aria-label={`${title}. ${inOrder.length} ${inOrder.length === 1 ? "reading" : "readings"}, ${formatShortDate(inOrder[0].at)} to ${formatShortDate(readings[0].at)}. They are listed below.`}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{ height: height + 22 }}
    >
      {width ? (
        <>
          <View className="pointer-events-none absolute inset-0">
            <Svg width={width} height={height}>
              {ticks.map((tick) => (
                <Line key={tick} x1={LEFT} x2={width} y1={yOf(tick)} y2={yOf(tick)} stroke={colors.line} strokeWidth={1} />
              ))}
              {current ? <Line x1={seen} x2={seen} y1={TOP} y2={height - TOP} stroke={colors.strong} strokeWidth={1} /> : null}
              {lines.map((values, line) => (
                <Polyline
                  key={names[line]}
                  points={values.map((value, index) => `${places[index]},${yOf(value)}`).join(" ")}
                  fill="none"
                  stroke={colors[LINES[line]]}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
              {lines.map((values, line) =>
                values.map((value, index) =>
                  hasDots || index === shown ? (
                    <Circle
                      key={`${line} ${inOrder[index].id}`}
                      cx={places[index]}
                      cy={yOf(value)}
                      r={index === shown ? 5.5 : 4}
                      fill={colors[LINES[line]]}
                      stroke={isPhone ? colors.card : colors.surface}
                      strokeWidth={index === shown ? 2 : 1}
                    />
                  ) : null,
                ),
              )}
            </Svg>
            {ticks.map((tick) => (
              <Text key={tick} kind="small" tone="faint" className="absolute left-0 w-8 text-right tabular-nums" style={{ top: yOf(tick) - 9 }}>
                {tick}
              </Text>
            ))}
            {days.map(({ x, label }, index) => (
              <Text
                key={label}
                kind="small"
                tone="faint"
                numberOfLines={1}
                className={`absolute w-24 ${days.length === 1 ? "text-center" : index === 0 ? "" : index === days.length - 1 ? "text-right" : "text-center"}`}
                style={{
                  top: height + 2,
                  left: days.length === 1 ? x - 48 : index === 0 ? x - SIDE / 2 : index === days.length - 1 ? x - 96 + SIDE / 2 : x - 48,
                }}
              >
                {label}
              </Text>
            ))}
            {current ? (
              <View
                className="absolute rounded-lg border border-line bg-page px-2.5 py-1.5 shadow-pop web:md:bg-surface"
                style={{ top: TOP, ...(isOnRight ? { right: width - seen + 10 } : { left: seen + 10 }) }}
              >
                <Text kind="strong" className="tabular-nums">
                  {fullText(current)}
                </Text>
                <Text kind="small" tone="faint">
                  {whenLabel(current.at)}
                </Text>
              </View>
            ) : null}
          </View>
          {/* A finger taps what a mouse points at. */}
          <Pressable
            accessible={false}
            tabIndex={-1}
            onPress={({ nativeEvent }) => point(placeOf(nativeEvent))}
            className="absolute inset-0 web:cursor-default"
            {...hover}
          />
        </>
      ) : null}
    </View>
  );
}

/** Which colour is which line. The words carry it too. */
export function ChartKey({ names }: { names: string[] }) {
  const { colors } = useTheme();
  if (names.length < 2) return null;
  return (
    <View className="flex-row items-center gap-3">
      {names.map((name, line) => (
        <View key={name} className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors[LINES[line]] }} />
          <Text kind="help" tone="quiet">
            {name}
          </Text>
        </View>
      ))}
    </View>
  );
}
