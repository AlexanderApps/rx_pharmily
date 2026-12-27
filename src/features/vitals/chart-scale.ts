/** Round numbers around the values, a few of them, for the lines behind a chart: 60, 80, 100. */
export function roundTicks(values: number[], wanted = 4): number[] {
  const least = Math.min(...values);
  const most = Math.max(...values);
  // One value, or several that are the same, still needs some room.
  const span = most - least || Math.max(Math.abs(most) * 0.1, 1);
  const rough = span / wanted;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((one) => one * power >= rough) ?? 10) * power;
  const digits = Math.max(0, -Math.floor(Math.log10(step)));
  const start = Math.floor((least - (most === least ? span / 2 : 0)) / step);
  const end = Math.ceil((most + (most === least ? span / 2 : 0)) / step);
  return Array.from({ length: end - start + 1 }, (_, index) => Number(((start + index) * step).toFixed(digits)));
}

/** Moments spread evenly between the first and the last. */
export function spread(first: number, last: number, count: number): number[] {
  if (first === last || count < 2) return [first];
  return Array.from({ length: count }, (_, index) => first + ((last - first) * index) / (count - 1));
}

/** Which one is closest to this place. */
export const nearest = (places: number[], at: number): number =>
  places.reduce((best, place, index) => (Math.abs(place - at) < Math.abs(places[best] - at) ? index : best), 0);
