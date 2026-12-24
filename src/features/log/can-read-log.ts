import type { PlatformSession } from "../../lib/api/generated/model/index.valibot.ts";

/** The log shows the totals of payments, so it needs both rights. */
export function canReadLog({ permissions }: PlatformSession): boolean {
  return (
    permissions.includes("invoices.view") && permissions.includes("audit.view")
  );
}
