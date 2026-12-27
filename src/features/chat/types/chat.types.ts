/** As the database stores it. The names are the same as those of the apps. */
export type LinkedType = "rfq" | "mediscope" | "donation" | "job";

/** A record that is talked about, with the words it was sent with. */
export interface Linked {
  type: LinkedType;
  id: string;
  /** Jobs have none. */
  code: string;
  title: string;
  subtitle: string;
  status: string;
}
