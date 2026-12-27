/** Named as in the database. It also has "closed", which nothing uses any more. */
export type RxLinkStatus = "pending" | "acknowledged" | "responded" | "rejected" | "resolved";

/** What is in a photo. */
export type RxLinkImageType = "prescription" | "medication";
