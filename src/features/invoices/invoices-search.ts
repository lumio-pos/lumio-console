import * as v from "valibot";
import { PageNumber, SearchText } from "../../lib/paged-list.ts";

/** The first one is what the page opens with: the work that waits. */
export const InvoicesView = v.picklist(["open", "paid", "all"]);
export type InvoicesView = v.InferOutput<typeof InvoicesView>;

/** Only for the paid ones. The others have one order each. */
export const PaidSort = v.picklist(["-paidAt", "paidAt"]);
export type PaidSort = v.InferOutput<typeof PaidSort>;

/** The address of the list of invoices. */
export const InvoicesSearch = v.object({
  search: SearchText,
  page: PageNumber,
  status: v.optional(v.fallback(InvoicesView, "open"), "open"),
  sort: v.optional(v.fallback(PaidSort, "-paidAt"), "-paidAt"),
});
