import { newId } from "@/shared/utils/new-id";
import type { Ad, Media } from "./api";
import { PLANS, type Plan } from "./plans";
import { FDA_ID_REQUIRED_CATEGORIES, type AdCategory } from "./types/ads.types";

/** An ad while it is being written. */
export interface Draft {
  id: string;
  title: string;
  text: string;
  /** Up to six photos, or one video. */
  media: Media[];
  category: AdCategory | null;
  fdaNumber: string;
  website: string;
  plan: Plan;
  /** Made with the ad. It is for one amount, so another plan gets another one. */
  payment: { id: string; reference: string };
}

export const MOST_PHOTOS = 6;

const newPayment = () => ({ id: newId(), reference: `AD${Date.now()}` });

export const newDraft = (): Draft => ({
  id: newId(),
  title: "",
  text: "",
  media: [],
  category: null,
  fdaNumber: "",
  website: "",
  plan: PLANS[1],
  payment: newPayment(),
});

export const withPlan = (planId: string): Pick<Draft, "plan" | "payment"> => ({
  plan: PLANS.find((plan) => plan.id === planId) ?? PLANS[0],
  payment: newPayment(),
});

export const draftOf = (ad: Ad): Draft => ({
  id: ad.id,
  title: ad.title,
  text: ad.text,
  media: ad.media,
  category: ad.category,
  fdaNumber: ad.fdaNumber,
  website: ad.website ?? "",
  plan: ad.plan,
  payment: newPayment(),
});

export const needsFda = (category: AdCategory | null): boolean =>
  !!category && FDA_ID_REQUIRED_CATEGORIES.includes(category);

/** The address as it can be opened, null when it isn't one. People leave out the "https://". */
export function websiteOf(text: string): string | null {
  const typed = text.trim();
  if (!typed || /\s/.test(typed)) return null;
  const address = /^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[^/]+:\d+/.test(typed) ? typed : `https://${typed}`;
  return /^https?:\/\/[^/\s.]+(\.[^/\s.]+)+([/:?#]\S*)?$/i.test(address) ? address : null;
}

export type DraftField = "title" | "text" | "category" | "fdaNumber" | "website";
export type Missing = Partial<Record<DraftField, string>>;

/** What has to be put right before it can be sent. Empty when it is ready. */
export function whatIsMissing(draft: Draft): Missing {
  const missing: Missing = {};
  if (!draft.title.trim()) missing.title = "Give it a title.";
  if (!draft.text.trim()) missing.text = "Say what you offer.";
  if (!draft.category) missing.category = "Choose one.";
  if (needsFda(draft.category) && !draft.fdaNumber.trim()) missing.fdaNumber = "Add the FDA number.";
  if (draft.website.trim() && !websiteOf(draft.website)) missing.website = "Check the address, such as example.com.";
  return missing;
}
