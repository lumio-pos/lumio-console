import { defineMessage, defineMessages, type IntlShape } from "react-intl";
import type {
  PlatformTenantDetail,
  PlatformTenantExtension,
} from "../../lib/api/generated/model/index.valibot.ts";
import { daysUntil } from "../../lib/wib.ts";

const extensionMessage = defineMessage<{
  days: number;
  date: string;
  name: string;
}>({
  id: "shops.extension.last",
  defaultMessage: "{days, number} hari, {date} oleh {name}",
});
const messages = defineMessages({
  today: { id: "shops.extension.today", defaultMessage: "hari ini" },
});

/** The most days that a role other than Owner can add. */
export const LIMIT_DAYS = { trial: 30, grace: 14 };

export type RunningPeriod = { state: "trial" | "grace"; endsAt: string };

/** What can be extended: a trial that nobody has paid for yet, or a grace. */
export function runningPeriod({
  subscription: { status, currentPeriodStart },
  suspension,
}: PlatformTenantDetail): RunningPeriod | null {
  const { state, stateEndsAt } = status;
  if (suspension !== null || stateEndsAt === null) return null;
  if (state === "grace") return { state, endsAt: stateEndsAt };
  // After a payment the paid period follows the trial.
  if (state === "trial" && currentPeriodStart === null) {
    return { state, endsAt: stateEndsAt };
  }
  return null;
}

/** "7 hari, hari ini oleh Bagas Prakoso" */
export function describeExtension(
  intl: IntlShape,
  { days, at, actorName }: PlatformTenantExtension,
): string {
  return intl.formatMessage(extensionMessage, {
    days,
    date:
      daysUntil(new Date(at)) === 0
        ? intl.formatMessage(messages.today)
        : intl.formatDate(at, { dateStyle: "medium" }),
    name: actorName,
  });
}
