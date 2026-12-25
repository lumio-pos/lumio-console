import * as v from "valibot";

export const SalesPeriod = v.picklist(["today", "yesterday", "week", "month"]);
export type SalesPeriod = v.InferOutput<typeof SalesPeriod>;

/** The address of what a shop shows under support access. */
export const SalesSearch = v.object({
  view: v.optional(
    v.fallback(v.picklist(["sales", "failed"]), "sales"),
    "sales",
  ),
  outletId: v.optional(
    v.fallback(v.optional(v.pipe(v.string(), v.uuid())), undefined),
  ),
  period: v.optional(v.fallback(SalesPeriod, "today"), "today"),
});
export type SalesSearch = v.InferOutput<typeof SalesSearch>;
