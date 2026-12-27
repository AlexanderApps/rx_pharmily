import type { AdCategory } from "./types/ads.types";

/** The words people see for each kind. The database keeps its own. */
export const AD_CATEGORIES: Record<AdCategory, string> = {
  medication: "Medicine",
  "medical-device": "Medical device",
  service: "Service",
  equipment: "Equipment",
  other: "Other",
};

export interface Plan {
  id: string;
  /** The previous app shows this name. */
  name: string;
  days: number;
  price: number;
}

// No table holds these. An ad keeps the name, days and price it was bought for.
export const PLANS: Plan[] = [
  { id: "plan-7", name: "7-Day Basic", days: 7, price: 150 },
  { id: "plan-30", name: "30-Day Featured", days: 30, price: 500 },
  { id: "plan-90", name: "90-Day Premium", days: 90, price: 1200 },
];

/** From this many days on an ad comes before the others. */
export const FEATURED_DAYS = 30;

/** "30 days, featured" */
export const planText = (days: number) => `${days} days${days >= FEATURED_DAYS ? ", featured" : ""}`;

export const moneyText = (amount: number, currency = "GHS") =>
  `${currency} ${amount.toLocaleString("en", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 })}`;
