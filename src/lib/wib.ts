export const WIB = "Asia/Jakarta";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Today's date in WIB, written like a date of the API: 2027-01-10. */
export function todayInWib(): string {
  return dateInWib(new Date());
}

/** The days from today until the date of an instant, negative when it is over. */
export function daysUntil(instant: Date): number {
  return (Date.parse(dateInWib(instant)) - Date.parse(todayInWib())) / DAY_MS;
}

/**
 * The last moment of a period. The API gives the first moment after it, which
 * for a period that ends at midnight is already the next day.
 */
export function lastMoment(periodEnd: string): Date {
  return new Date(Date.parse(periodEnd) - 1);
}

/**
 * The last day of the period of an invoice. Unlike `lastMoment` a whole day
 * earlier, because the next period starts on the day and at the hour of
 * `periodEnd`, and that day belongs to it.
 */
export function lastDayOfPeriod(periodEnd: string): Date {
  return new Date(Date.parse(periodEnd) - DAY_MS);
}

/** The date of an instant in WIB, written like a date of the API. */
export function dateInWib(instant: Date): string {
  // Seven hours ahead of UTC all year.
  return new Date(instant.getTime() + 7 * HOUR_MS).toISOString().slice(0, 10);
}
