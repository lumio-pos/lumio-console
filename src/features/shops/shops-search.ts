import * as v from "valibot";
import { PlatformTenantState } from "../../lib/api/generated/model/index.valibot.ts";
import { PageNumber, SearchText } from "../../lib/paged-list.ts";

/** The first one is what the page opens with. */
export const ShopsSort = v.picklist([
  "-createdAt",
  "createdAt",
  "name",
  "-name",
]);
export type ShopsSort = v.InferOutput<typeof ShopsSort>;

/** The address of the list of shops. */
export const ShopsSearch = v.object({
  search: SearchText,
  page: PageNumber,
  /** Left out for the shops in every state. */
  state: v.optional(v.fallback(v.optional(PlatformTenantState), undefined)),
  sort: v.optional(v.fallback(ShopsSort, "-createdAt"), "-createdAt"),
});
