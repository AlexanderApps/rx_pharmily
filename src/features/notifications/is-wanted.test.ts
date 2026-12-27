import { isWanted, OFF_AT_FIRST as offOnServer } from "../../../supabase/functions/send-push/is-wanted";
import { hiddenKinds, OFF_AT_FIRST } from "./api";
import { CHOICES } from "./choices";
import { kindsIn, NOTICE_SECTIONS } from "./kinds";

const every = kindsIn(NOTICE_SECTIONS.map((section) => section.id));

it("rings for exactly what the app shows", () => {
  expect([...offOnServer].sort()).toEqual([...OFF_AT_FIRST].sort());
  const chosen = [
    { category: "jobs_new_entry", enabled: true },
    { category: "chat_new_message", enabled: false },
  ];
  const hidden = hiddenKinds(chosen);
  for (const kind of every) {
    expect([kind, isWanted(kind, chosen.find((one) => one.category === kind)?.enabled)]).toEqual([kind, !hidden.includes(kind)]);
  }
});

it("tells an owner about someone who wants to join, without switching anything on", () => {
  expect(isWanted("facility_membership_request_received", undefined)).toBe(true);
  expect(hiddenKinds([])).not.toContain("facility_membership_request_received");
});

it("has a switch for every kind, once", () => {
  const switched = CHOICES.flatMap((group) => group.choices.flatMap((choice) => choice.kinds));
  expect([...switched].sort()).toEqual([...every].sort());
});
