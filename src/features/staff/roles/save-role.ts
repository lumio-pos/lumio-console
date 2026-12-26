import { updatePlatformRole } from "../../../lib/api/generated/endpoints.ts";
import type {
  PlatformRole,
  PlatformRoleUpdate,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { ApiError } from "../../../lib/api/request.ts";

// The contract v0.2.0 has neither `shownPermissions` nor E-700018, and that API
// ignores the field. This file goes away with the first contract after it.
type RoleUpdate = PlatformRoleUpdate & {
  /** What the person saw. The API refuses the save when it is outdated. */
  shownPermissions?: PlatformRole["permissions"];
};

export function saveRole(roleId: string, update: RoleUpdate) {
  return updatePlatformRole(roleId, update);
}

/** Another Owner changed the permissions after they were shown. */
export function isRoleOutdated(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.errors.some(({ code }) => String(code) === "E-700018")
  );
}
