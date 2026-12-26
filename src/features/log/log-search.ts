import * as v from "valibot";
import { FilterId } from "../../lib/paged-list.ts";

/** In the order of the contract. */
export const LogAction = v.picklist([
  "staff.sign_in",
  "staff.sign_in_failed",
  "staff.sign_out",
  "staff.set_up",
  "staff.create",
  "staff.update",
  "staff.delete",
  "staff.send_setup_link",
  "staff.owner_link",
  "role.create",
  "role.update",
  "role.delete",
  "invoice.mark_paid",
  "tenant.extend",
  "tenant.suspend",
  "tenant.unsuspend",
  "tenant.deleted",
  "support_access.request",
  "support_access.allow",
  "support_access.refuse",
  "support_access.end",
  "support_access.list_sales",
  "support_access.open_sale",
  "support_access.list_failed_operations",
  "support_access.open_failed_operation",
]);
export type LogAction = v.InferOutput<typeof LogAction>;

/** They go up to now, so each day they stand for other days. */
const LogPeriod = v.picklist(["today", "week", "month"]);
export const logPeriods = LogPeriod.options;
export const isLogPeriod = (
  date: string,
): date is v.InferOutput<typeof LogPeriod> => v.is(LogPeriod, date);

// The API takes no year of more than four digits, and there was no log before.
const isDay = (day = "") =>
  /^2\d{3}-\d{2}-\d{2}$/.test(day) &&
  // The browser makes 3 March out of 31 February.
  new Date(`${day}T00:00:00Z`).toJSON()?.startsWith(day) === true;

/** The first and the last day in WIB: "2026-12-03..2026-12-10". */
const LogDays = v.pipe(
  v.string(),
  v.check((days) => {
    const [first = "", last = "", ...others] = days.split("..");
    return isDay(first) && isDay(last) && first <= last && others.length === 0;
  }),
);

const LogDate = v.union([LogPeriod, LogDays]);
export type LogDate = v.InferOutput<typeof LogDate>;

/** The address of the log: its filters. */
export const LogSearch = v.object({
  actorStaffId: FilterId,
  tenantId: FilterId,
  action: v.optional(v.fallback(v.optional(LogAction), undefined)),
  date: v.optional(v.fallback(v.optional(LogDate), undefined)),
});
export type LogSearch = v.InferOutput<typeof LogSearch>;
