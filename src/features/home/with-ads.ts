const EVERY = 4;

export type FeedRow<Entry, Ad> = { entry: Entry; ad?: undefined } | { ad: Ad; entry?: undefined };

/**
 * An ad after every four requests, each ad once. When the list ends sooner, one more comes
 * last, so a quiet day has an ad as well.
 */
export function withAds<Entry, Ad>(entries: Entry[], ads: Ad[], hasMore: boolean): FeedRow<Entry, Ad>[] {
  const rows = entries.flatMap((entry, index): FeedRow<Entry, Ad>[] => {
    const isFourth = (index + 1) % EVERY === 0;
    const ad = isFourth ? ads[(index + 1) / EVERY - 1] : undefined;
    return ad ? [{ entry }, { ad }] : [{ entry }];
  });
  const last = ads[Math.floor(entries.length / EVERY)];
  return !hasMore && entries.length % EVERY && last ? [...rows, { ad: last }] : rows;
}
