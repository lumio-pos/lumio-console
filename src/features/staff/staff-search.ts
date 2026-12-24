import * as v from "valibot";
import { PageNumber } from "../../lib/paged-list.ts";

/** The address of the list of staff. */
export const StaffSearch = v.object({
  // One that is broken is left out, so that a link that somebody cut off still
  // opens the list.
  roleId: v.optional(
    v.fallback(v.optional(v.pipe(v.string(), v.uuid())), undefined),
  ),
  page: PageNumber,
});
