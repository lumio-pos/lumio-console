import * as v from "valibot";
import { FilterId, PageNumber } from "../../lib/paged-list.ts";

/** The address of the list of staff. */
export const StaffSearch = v.object({
  roleId: FilterId,
  page: PageNumber,
});
