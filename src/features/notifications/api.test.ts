import { hiddenKinds, toNotice } from "./api";
import { byDay } from "./by-day";
import { kindOf, kindsIn, NOTICE_SECTIONS } from "./kinds";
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
  expect(toNotice(row("kyc_decision"))).toMatchObject({ icon: "shield-check-outline" });
  expect(toNotice(row("kyc_decision")).app).toBeUndefined();
});

it("knows every kind there is, each in one section", () => {
  const kinds = NOTICE_SECTIONS.flatMap((section) => Object.keys(section.kinds));
  expect(new Set(kinds).size).toBe(kinds.length);
  expect(kinds).toHaveLength(30);
  expect(kindsIn(["ad"])).toEqual(["ads_status_decision", "ads_new_comment"]);
  expect(kindsIn([])).toEqual([]);
  expect(kindOf("something_new")).toEqual({ icon: "bell-outline" });
});

it("puts them under the day they came", () => {
  const at = (id: string, createdAt: string) => ({ ...toNotice(row("kyc_decision")), id, createdAt });
  const days = byDay(
    [at("a", "2026-12-27T07:00:00"), at("b", "2026-12-26T23:59:00"), at("c", "2026-12-26T16:20:00"), at("d", "2026-12-20T10:00:00")],
    new Date("2026-12-27T08:00:00"),
  );
  expect(days.map((day) => [day.label, day.notices.map((one) => one.time)])).toEqual([
    ["Today", ["1 h"]],
    ["Yesterday", ["11:59 pm", "4:20 pm"]],
    ["Earlier", ["20 Dec"]],
  ]);
});
