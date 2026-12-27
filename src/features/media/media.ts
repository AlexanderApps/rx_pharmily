export type MediaType = "image" | "video";

/** A photo or video that belongs to an ad or a post. */
export interface Media {
  id: string;
  type: MediaType;
  url: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
}

export interface MediaRow {
  id: string;
  type: MediaType;
  uri: string;
  size_bytes: number | string;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
}

export const MEDIA_COLUMNS = "id, type, uri, size_bytes, width, height, duration_ms";

export const MOST_PHOTOS = 6;
export const MOST_BYTES = 20 * 1024 * 1024;

/** The tables have no order of their own, so saving gives the rows ids that go up. */
export const inOrder = (ids: string[]): string[] => [...ids].sort((a, b) => a.localeCompare(b));

export const toMedia = (rows: MediaRow[]): Media[] =>
  rows
    .map((row) => ({
      id: row.id,
      type: row.type,
      url: row.uri,
      sizeBytes: Number(row.size_bytes),
      width: row.width,
      height: row.height,
      durationMs: row.duration_ms,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

/** The rows to save, in the order they were put in. */
export function toMediaRows(media: Media[]): MediaRow[] {
  const ids = inOrder(media.map((one) => one.id));
  return media.map((one, index) => ({
    id: ids[index],
    type: one.type,
    uri: one.url,
    size_bytes: one.sizeBytes,
    width: one.width,
    height: one.height,
    duration_ms: one.durationMs,
  }));
}
