import type {
  PlatformTenant,
  PlatformTenantDetail,
  SubscriptionStatus,
} from "../lib/api/generated/model/index.valibot.ts";

const subscriptionStatus: SubscriptionStatus = {
  state: "active",
  sellingAllowed: true,
  stateEndsAt: "2027-01-31T17:00:00.000Z",
  changedAt: "2026-10-31T17:00:00.000Z",
  suspendedAt: null,
};

/** A shop as a row of the list. */
export function shop(changes: Partial<PlatformTenant> = {}): PlatformTenant {
  return {
    id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8e01",
    name: "Kopi Senja",
    createdAt: "2026-09-30T18:30:00.000Z",
    subscriptionStatus,
    activeOutletCount: 2,
    ...changes,
  };
}

/** The API says in the status too that a shop is suspended. */
export function shopDetail(
  changes: Partial<PlatformTenantDetail> = {},
): PlatformTenantDetail {
  const { id, name, createdAt } = shop();
  const detail: PlatformTenantDetail = {
    id,
    name,
    createdAt,
    subscription: {
      status: subscriptionStatus,
      billingInterval: "monthly",
      trialEndsAt: "2026-10-31T17:00:00.000Z",
      currentPeriodStart: "2026-10-31T17:00:00.000Z",
      currentPeriodEnd: "2027-01-31T17:00:00.000Z",
      graceEndsAt: null,
      deletionScheduledAt: null,
      billableOutlets: 1,
    },
    outlets: [
      {
        id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8e11",
        name: "Senja Tebet",
        isActive: true,
      },
      {
        id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8e12",
        name: "Senja Bogor",
        isActive: false,
      },
    ],
    owners: [{ name: "Dewi", email: "dewi@example.com" }],
    lastExtension: null,
    graceEndsBefore: null,
    suspension: null,
    ...changes,
  };
  if (!detail.suspension) return detail;
  const { subscription, suspension } = detail;
  const status = {
    ...subscription.status,
    sellingAllowed: false,
    suspendedAt: suspension.at,
  };
  return { ...detail, subscription: { ...subscription, status } };
}
