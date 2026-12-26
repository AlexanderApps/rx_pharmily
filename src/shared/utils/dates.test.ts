import { isDayAllowed, monthDays, moveDay, withTimeOf } from "./calendar";
import { formatDate, formatDateTime, formatShortDate } from "./format-date";
import { timeLeft } from "./time-left";

const at = (day: number, hour = 12, minute = 0, month = 11, year = 2026) => new Date(year, month, day, hour, minute);

describe("dates as people read them", () => {
  it("puts the day first and drops :00", () => {
    expect(formatDate(at(4, 17, 0, 0, 2027))).toBe("4 Jan 2027");
    expect(formatDateTime(at(4, 17, 0, 0, 2027))).toBe("4 Jan 2027, 5 pm");
    expect(formatDateTime(at(4, 9, 30, 0, 2027))).toBe("4 Jan 2027, 9:30 am");
  });
  it("shows the year only when it isn't this one", () => {
    expect(formatShortDate(at(30), at(26))).toBe("30 Dec");
    expect(formatShortDate(at(4, 17, 0, 0, 2027), at(26))).toBe("4 Jan 2027");
  });
});

describe("calendar", () => {
  it("shows whole weeks from Monday", () => {
    const days = monthDays(at(15));
    expect(days.length % 7).toBe(0);
    expect(days[0].getDay()).toBe(1);
    expect(days.filter((day) => day.getMonth() === 11)).toHaveLength(31);
  });
  it("needs only four weeks for a February that starts on a Monday", () => {
    expect(monthDays(new Date(2027, 1, 10))).toHaveLength(28);
  });
  it("allows all of the first and last day", () => {
    expect(isDayAllowed(at(26, 0), at(26, 17))).toBe(true);
    expect(isDayAllowed(at(25, 23), at(26, 17))).toBe(false);
    expect(isDayAllowed(at(27), undefined, at(26, 23))).toBe(false);
  });
  it("moves with the arrow keys, across months", () => {
    expect(formatDate(moveDay(at(31), "ArrowRight")!)).toBe("1 Jan 2027");
    expect(formatDate(moveDay(new Date(2027, 0, 31), "PageDown")!)).toBe("28 Feb 2027");
    expect(moveDay(at(1), "a")).toBeNull();
  });
  it("keeps the time when the day changes", () => {
    expect(formatDateTime(withTimeOf(at(30), at(26, 17)))).toBe("30 Dec 2026, 5 pm");
  });
});

describe("time left", () => {
  const now = at(26, 16);
  it.each([
    [at(4, 17, 0, 0, 2027), "open", "Closes 4 Jan 2027, 5 pm.", "9 days left"],
    [at(27, 17), "open", "Closes 27 Dec, 5 pm.", "1 day left"],
    [at(26, 18), "soon", "Closes today at 6 pm.", undefined],
    [at(27, 9), "soon", "Closes tomorrow at 9 am.", undefined],
    [at(26, 16, 20), "soon", "Closes today at 4:20 pm.", "20 minutes left"],
    [at(26, 15), "over", "Closed today at 3 pm.", undefined],
    [at(25, 18), "over", "Closed yesterday.", undefined],
    [at(20, 18), "over", "Closed 20 Dec.", undefined],
  ])("%s is %s", (deadline, state, title, text) => {
    expect(timeLeft(deadline, now)).toEqual({ state, title, text });
  });
});
