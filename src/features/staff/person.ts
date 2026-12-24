import type { PlatformStaff } from "../../lib/api/generated/model/index.valibot.ts";

export type Access = "active" | "waiting" | "expired";

/**
 * Only `hasAccess` says who can sign in. A person without a set-up link can be
 * one of a restored database, who needs a new link.
 */
export function accessOf({
  hasAccess,
  setupLinkExpiresAt,
}: PlatformStaff): Access {
  if (hasAccess) return "active";
  return setupLinkExpiresAt && Date.parse(setupLinkExpiresAt) > Date.now()
    ? "waiting"
    : "expired";
}

export function firstName({ name }: PlatformStaff): string {
  const [first = name] = name.split(" ");
  return first;
}
