import { defineMessage, defineMessages, type IntlShape } from "react-intl";
import type {
  PlatformTenantDetail,
  PlatformTenantExtension,
} from "../../lib/api/generated/model/index.valibot.ts";
import { daysBetween, daysUntil } from "../../lib/wib.ts";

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

/** The most days that the API adds at once, for an Owner too. */
const MOST_DAYS = 365;

export type Limit = {
  days: number;
  /** What sets it: the role, the API, or the last day to pay the invoice. */
  by: "role" | "api" | "payment";
};

/** The most days that this person can add to the period now. */
export function extensionLimit(
  { graceEndsBefore }: PlatformTenantDetail,
  { state, endsAt }: RunningPeriod,
  isOwner: boolean,
): Limit {
  const limit: Limit = isOwner
    ? { days: MOST_DAYS, by: "api" }
    : { days: LIMIT_DAYS[state], by: "role" };
  if (graceEndsBefore === null) return limit;
  // The new end has to be before that instant, not at it.
  const days = Math.ceil(daysBetween(endsAt, graceEndsBefore)) - 1;
  return days < limit.days ? { days, by: "payment" } : limit;
}

/** Why this person cannot extend the shop now, or null. */
export function extensionObstacle(
  shop: PlatformTenantDetail,
  isOwner: boolean,
): "suspended" | "notRunning" | "extended" | "longest" | null {
  if (shop.suspension) return "suspended";
  const period = runningPeriod(shop);
  if (!period) return "notRunning";
  if (!isOwner && shop.lastExtension) return "extended";
  return extensionLimit(shop, period, isOwner).days < 1 ? "longest" : null;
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
