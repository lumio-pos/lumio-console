import * as v from "valibot";
import { PageNumber, SearchText } from "../../lib/paged-list.ts";

/** The first one is what the page opens with: the work that waits. */
export const InvoicesView = v.picklist(["open", "paid", "all"]);
export type InvoicesView = v.InferOutput<typeof InvoicesView>;

/** The address of the list of invoices. */
export const InvoicesSearch = v.object({
  search: SearchText,
  page: PageNumber,
  status: v.optional(v.fallback(InvoicesView, "open"), "open"),
});
