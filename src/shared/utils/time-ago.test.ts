import { timeAgo, timeAgoInText, timeAgoLabel } from "./time-ago";

const now = new Date(2026, 11, 26, 14, 0);

it.each([
  [new Date(2026, 11, 26, 13, 59, 30), "Just now"],
  [new Date(2026, 11, 26, 13, 55), "5 min"],
  [new Date(2026, 11, 26, 11, 30), "2 h"],
  [new Date(2026, 11, 25, 9, 0), "Yesterday"],
  [new Date(2026, 11, 20, 9, 0), "20 Dec"],
  [new Date(2025, 11, 20, 9, 0), "20 Dec 2025"],
])("%s is %s", (then, words) => {
  expect(timeAgo(then, now)).toBe(words);
});

it("fits in a sentence", () => {
  expect(timeAgoInText(new Date(2026, 11, 26, 11, 30), now)).toBe("2 h ago");
  expect(timeAgoInText(new Date(2026, 11, 25, 9, 0), now)).toBe("yesterday");
  expect(timeAgoInText(new Date(2026, 11, 20, 9, 0), now)).toBe("20 Dec");
});

it("stands on its own", () => {
  expect(timeAgoLabel(new Date(2026, 11, 26, 11, 30), now)).toBe("2 h ago");
  expect(timeAgoLabel(new Date(2026, 11, 25, 9, 0), now)).toBe("Yesterday");
});

it("still counts hours just after midnight", () => {
  expect(timeAgo(new Date(2026, 11, 25, 23, 0), new Date(2026, 11, 26, 1, 0))).toBe("2 h");
});
