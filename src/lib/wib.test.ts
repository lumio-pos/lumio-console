import { expect, onTestFinished, test, vi } from "vitest";
import { addMonths, daysUntil, lastMoment, todayInWib } from "./wib.ts";

function setClock(instant: string) {
  vi.useFakeTimers({ now: new Date(instant) });
  onTestFinished(() => void vi.useRealTimers());
}

test("a day begins at midnight in WIB, and one hour can be a day away", () => {
  const halfPastMidnight = new Date("2026-12-24T17:30:00.000Z");

  setClock("2026-12-24T16:59:59.999Z");
  expect(todayInWib()).toBe("2026-12-24");
  expect(daysUntil(halfPastMidnight)).toBe(1);

  setClock("2026-12-24T17:00:00.000Z");
  expect(todayInWib()).toBe("2026-12-25");
  expect(daysUntil(halfPastMidnight)).toBe(0);

  setClock("2026-12-26T01:00:00.000Z");
  expect(daysUntil(halfPastMidnight)).toBe(-1);
});

test("a period that ends at midnight has its last day before it", () => {
  // The afternoon of 31 December. The period ends when January begins.
  setClock("2026-12-31T08:00:00.000Z");
  expect(daysUntil(lastMoment("2026-12-31T17:00:00.000Z"))).toBe(0);
  // A trial ends at the hour of the sign-up, so its last day is the same one.
  expect(daysUntil(lastMoment("2027-01-01T03:24:00.000Z"))).toBe(1);
});

test.each([
  // 01:00 in WIB, which is still the day before in UTC.
  ["2027-01-08T18:00:00.000Z", 1, "2027-02-08T18:00:00.000Z"],
  // 31 January and the last day of February.
  ["2027-01-31T03:00:00.000Z", 1, "2027-02-28T03:00:00.000Z"],
  ["2028-02-29T03:00:00.000Z", 12, "2029-02-28T03:00:00.000Z"],
])("%s and %i months later is %s", (from, months, to) => {
  expect(addMonths(new Date(from), months).toISOString()).toBe(to);
});
