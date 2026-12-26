import { defineMessage, type IntlShape } from "react-intl";
import { dateInWib, todayInWib } from "../../lib/wib.ts";

const todayMessage = defineMessage<{ time: string }>({
  id: "support.moment.today",
  defaultMessage: "Hari ini, {time}",
});

/**
 * "Hari ini, 14.21", or else "20 Des 2026, 21.08". The short form leaves out
 * the year when it is the one of today.
 */
export function formatMoment(
  intl: IntlShape,
  instant: string,
  { isShort = false }: { isShort?: boolean } = {},
): string {
  const at = new Date(instant);
  const time = intl.formatTime(at, { timeStyle: "short" });
  if (dateInWib(at) === todayInWib()) {
    return intl.formatMessage(todayMessage, { time });
  }
  const date = isShort
    ? formatDay(intl, at)
    : intl.formatDate(at, { dateStyle: "medium" });
  return `${date}, ${time}`;
}

/** "27 Des", with the year only when it is not the one of today. */
export function formatDay(intl: IntlShape, at: Date): string {
  const isThisYear = dateInWib(at).slice(0, 4) === todayInWib().slice(0, 4);
  return intl.formatDate(at, {
    day: "numeric",
    month: "short",
    year: isThisYear ? undefined : "numeric",
  });
}

/** "Hari ini" is written small after another word. */
export function inSentence(moment: string): string {
  return moment.charAt(0).toLowerCase() + moment.slice(1);
}
