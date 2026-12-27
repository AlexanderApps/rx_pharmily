import type { DonationListItem } from "@/features/donations/api";
import { donationTitle } from "@/features/donations/api";
import type { SearchListItem } from "@/features/mediscope/api";
import type { JobListItem } from "@/features/rxjobs/api";
import type { RxRfqListItem } from "@/features/rxrfqs/api";
import type { Linked } from "./types/chat.types";

// Each section's record as it goes into a message. The words are kept with the message.

export const linkRequest = (one: Pick<RxRfqListItem, "id" | "code" | "title" | "facilityName" | "status">): Linked => ({
  type: "rfq",
  id: one.id,
  code: one.code,
  title: one.title,
  subtitle: one.facilityName,
  status: one.status,
});

export const linkSearch = (one: Pick<SearchListItem, "id" | "code" | "product" | "facilityName" | "status">): Linked => ({
  type: "mediscope",
  id: one.id,
  code: one.code,
  title: one.product,
  subtitle: one.facilityName,
  status: one.status,
});

export const linkDonation = (one: Pick<DonationListItem, "id" | "code" | "items" | "facilityName" | "status">): Linked => ({
  type: "donation",
  id: one.id,
  code: one.code,
  title: donationTitle(one),
  subtitle: one.facilityName,
  status: one.status,
});

export const linkJob = (one: Pick<JobListItem, "id" | "title" | "company" | "status">): Linked => ({
  type: "job",
  id: one.id,
  code: "",
  title: one.title,
  subtitle: one.company,
  status: one.status,
});
