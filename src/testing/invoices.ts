import type { PlatformInvoice } from "../lib/api/generated/model/index.valibot.ts";
import { shop } from "./shops.ts";

/** An open invoice for January 2027, due on the last day of December. */
export function invoice(
  changes: Partial<PlatformInvoice> = {},
): PlatformInvoice {
  const { id, name, subscriptionStatus, suspendedAt } = shop();
  return {
    id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8f01",
    number: "INV-100112",
    status: "open",
    tenant: { id, name, subscriptionStatus, suspendedAt },
    buyerName: name,
    billingInterval: "monthly",
    periodStart: "2026-12-31T17:00:00.000Z",
    periodEnd: "2027-01-31T17:00:00.000Z",
    issuedAt: "2026-12-16T18:00:00.000Z",
    dueAt: "2026-12-31T17:00:00.000Z",
    paidAt: null,
    paymentReference: null,
    total: 873032,
    ...changes,
  };
}

export function paidInvoice(changes: Partial<PlatformInvoice> = {}) {
  return invoice({
    status: "paid",
    // Midnight in WIB of the transfer date, 23 December.
    paidAt: "2026-12-22T17:00:00.000Z",
    paymentReference: "BCA 2312 0450",
    ...changes,
  });
}
