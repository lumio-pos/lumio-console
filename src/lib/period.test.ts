import { createIntl } from "react-intl";
import { expect, test } from "vitest";
import { formatPeriod } from "./period.ts";
import { WIB } from "./wib.ts";

const intl = createIntl({ locale: "id", timeZone: WIB });

test.each([
  ["2026-12-31T17:00:00.000Z", "2027-01-31T17:00:00.000Z", "1–31 Jan 2027"],
  // Ends at the hour of the sign-up, on the day that the next period has.
  [
    "2026-11-27T03:24:00.000Z",
    "2026-12-27T03:24:00.000Z",
    "27 Nov–26 Des 2026",
  ],
  [
    "2026-12-20T03:24:00.000Z",
    "2027-01-20T03:24:00.000Z",
    "20 Des 2026–19 Jan 2027",
  ],
])("the period from %s to %s reads %s", (start, end, text) => {
  expect(formatPeriod(intl, start, end)).toBe(text);
});
