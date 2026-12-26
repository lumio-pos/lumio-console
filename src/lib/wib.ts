export const WIB = "Asia/Jakarta";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Today's date in WIB, written like a date of the API: 2027-01-10. */
export function todayInWib(): string {
  return dateInWib(new Date());
}

/** The days from today until the date of an instant, negative when it is over. */
export function daysUntil(instant: Date): number {
  return daysBetween(todayInWib(), dateInWib(instant));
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

/** The first moment of a day, for a date of the API. */
export function midnightInWib(date: string): Date {
  return new Date(`${date}T00:00:00+07:00`);
}

/**
 * The same day of a later month at the same hour, counted on the calendar in
 * WIB, or the last day of a month that is too short.
 */
export function addMonths(instant: Date, months: number): Date {
  const wib = new Date(instant.getTime() + 7 * HOUR_MS);
  const day = wib.getUTCDate();
  wib.setUTCMonth(wib.getUTCMonth() + months);
  // A day that the month lacks runs over into the next one.
  if (wib.getUTCDate() !== day) wib.setUTCDate(0);
  return new Date(wib.getTime() - 7 * HOUR_MS);
}

/** The days between two dates or instants of the API, instants with a fraction. */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS;
}

export function addDays(instant: Date, days: number): Date {
  return new Date(instant.getTime() + days * DAY_MS);
}
