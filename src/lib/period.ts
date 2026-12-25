import type { IntlShape } from "react-intl";
import { lastDayOfPeriod } from "./wib.ts";

/** A period of the API with its last day: "1–31 Jan 2027". */
export function formatPeriod(
  intl: IntlShape,
  periodStart: string,
  periodEnd: string,
): string {
  return (
    intl
      .formatDateTimeRange(new Date(periodStart), lastDayOfPeriod(periodEnd), {
        dateStyle: "medium",
      })
      // Between two months some browsers put blanks around the dash.
      .replace(/\s*–\s*/, "–")
  );
}
