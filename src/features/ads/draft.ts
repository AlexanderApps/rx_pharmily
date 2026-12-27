import { newId } from "@/shared/utils/new-id";
import { websiteOf } from "@/shared/utils/website";
import type { Media } from "@/features/media/media";
import type { Ad } from "./api";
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
