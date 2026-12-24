import * as v from "valibot";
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
  sort: v.optional(v.fallback(ShopsSort, "-createdAt"), "-createdAt"),
});
