import type { PlatformAuditEntry } from "../lib/api/generated/model/index.valibot.ts";

/** An entry of the log, by default a sign-out, which has no details. */
export function logEntry(
  changes: Partial<PlatformAuditEntry> = {},
): PlatformAuditEntry {
  return {
    id: crypto.randomUUID(),
    at: "2026-12-12T08:47:00.000Z",
    actorStaffId: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d01",
    actorName: "Rina",
    actorKind: "staff",
    action: "staff.sign_out",
    tenantId: null,
    tenantName: null,
    invoiceNumber: null,
    details: null,
    ...changes,
  };
}
