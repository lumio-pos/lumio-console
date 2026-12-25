import * as v from "valibot";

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

// A part that is broken is left out, so that a link that somebody cut off still
// opens the log.
const Id = v.optional(
  v.fallback(v.optional(v.pipe(v.string(), v.uuid())), undefined),
);

/** The address of the log: its filters. A filter by date would be one more. */
export const LogSearch = v.object({
  actorStaffId: Id,
  tenantId: Id,
  action: v.optional(v.fallback(v.optional(LogAction), undefined)),
});
export type LogSearch = v.InferOutput<typeof LogSearch>;
