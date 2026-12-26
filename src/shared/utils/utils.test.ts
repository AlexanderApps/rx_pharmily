import { getMediscopeEffectiveDeadline, isJobPastDeadline, isMediscopePastDeadline, isRxRfqPastDeadline } from "./deadline";
import { formatAmount, formatCurrency } from "./format";
import { checkPhoneNumber } from "./phone-number";
import { isOlderVersion } from "./version";

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

describe("amounts", () => {
  it("always shows two decimals", () => {
    expect(formatAmount(1200)).toBe("1,200.00");
    expect(formatAmount(45.5)).toBe("45.50");
    expect(formatCurrency(19560, "GHS")).toBe("GHS 19,560.00");
  });
  it("never shows NaN", () => expect(formatAmount(Number("x"))).toBe("0.00"));
});

describe("deadlines", () => {
  it("closes an RxRFQ once its deadline passes", () => {
    expect(isRxRfqPastDeadline(daysFromNow(1))).toBe(false);
    expect(isRxRfqPastDeadline(daysFromNow(-1))).toBe(true);
  });
  it("keeps a job with no deadline open", () => expect(isJobPastDeadline(undefined)).toBe(false));
  it("gives a MediScope search with no deadline the default number of days", () => {
    const created = daysFromNow(-31);
    expect(getMediscopeEffectiveDeadline(undefined, created, 30).getTime()).toBe(created.getTime() + 30 * DAY);
    expect(isMediscopePastDeadline(undefined, created, 30)).toBe(true);
    expect(isMediscopePastDeadline(undefined, created, 60)).toBe(false);
  });
});

describe("minimum version", () => {
  it("compares numbers, not text", () => {
    expect(isOlderVersion("1.9.0", "1.10.0")).toBe(true);
    expect(isOlderVersion("2.0", "1.10.0")).toBe(false);
  });
  it("never locks someone out over an unreadable version", () => expect(isOlderVersion("", "1.0.0")).toBe(false));
});

describe("phone numbers", () => {
  it("reads a local Ghana mobile number", () => {
    expect(checkPhoneNumber("024 412 3456")).toEqual({ ok: true, e164: "+233244123456" });
  });
  it("refuses a landline, which can't receive a code, and nonsense", () => {
    expect(checkPhoneNumber("030 221 2345").ok).toBe(false);
    expect(checkPhoneNumber("hello").ok).toBe(false);
  });
});
