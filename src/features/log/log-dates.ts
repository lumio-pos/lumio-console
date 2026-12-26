import type { IntlShape } from "react-intl";
import type { PlatformAuditEntry } from "../../lib/api/generated/model/index.valibot.ts";
import { formatPeriod } from "../../lib/period.ts";
import { addDays, midnightInWib } from "../../lib/wib.ts";
import { isLogPeriod, type LogDate } from "./log-search.ts";

/** What the API is asked for: from the first instant until before the last. */
type Span = {
  from: PlatformAuditEntry["at"];
  /** Left out for a choice that goes up to now. */
  to?: PlatformAuditEntry["at"];
};

/** The days before today that belong to a period. */
const DAYS_BEFORE = { today: 0, week: 6, month: 29 };

export function spanOf(date: LogDate, today: string): Span {
  if (!isLogPeriod(date)) return spanOfDays(date);
  const from = addDays(midnightInWib(today), -DAYS_BEFORE[date]);
  return { from: from.toISOString() };
}

/** The days that a person picked: "3–10 Des 2026". */
export function formatDays(intl: IntlShape, days: string): string {
  const { from, to } = spanOfDays(days);
  return formatPeriod(intl, from, to);
}

function spanOfDays(days: string): Required<Span> {
  const [first = "", last = ""] = days.split("..");
  return {
    from: midnightInWib(first).toISOString(),
    to: addDays(midnightInWib(last), 1).toISOString(),
  };
}
