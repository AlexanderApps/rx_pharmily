// Whether a phone or browser should ring. Plain, so that it can be tested without a server
// (src/features/notifications/is-wanted.test.ts).

/** These start switched off. The app has the same list, in src/features/notifications/api.ts. */
export const OFF_AT_FIRST = ["rxrfq_new_entry", "donation_new_entry", "mediscope_new_entry", "jobs_new_entry", "rxlink_new_entry"];

/** `chosen` is what the person set for this kind. Nothing when they never touched it. */
export const isWanted = (category: string, chosen: boolean | null | undefined): boolean =>
  chosen ?? !OFF_AT_FIRST.includes(category);
