import { hiddenKinds, toNotice } from "./api";
import type { NotificationCategory } from "./types/notifications.types";

it("hides new listings until someone switches them on, and what they switched off", () => {
  const hidden = hiddenKinds([
    { category: "jobs_new_entry", enabled: true },
    { category: "chat_new_message", enabled: false },
    { category: "kyc_decision", enabled: true },
  ]);
  expect(hidden).toContain("rxrfq_new_entry");
  expect(hidden).toContain("chat_new_message");
  expect(hidden).not.toContain("jobs_new_entry");
  expect(hidden).not.toContain("kyc_decision");
});

const row = (category: NotificationCategory) => ({
  id: "1",
  category,
  title: "New quote",
  body: "RFQ-0241",
  read: false,
  created_at: "2026-12-26T10:00:00Z",
  link_pathname: "/rfqs/response-details",
  link_params: { id: "7" },
});

it("gives each one its app and its page", () => {
  expect(toNotice(row("rxrfq_response_received"))).toMatchObject({ app: "rfq", isNew: true, href: "/rfqs/quote?id=7" });
  expect(toNotice(row("kyc_decision"))).toMatchObject({ app: undefined, icon: "shield-check-outline" });
});
