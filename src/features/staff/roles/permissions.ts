import { defineMessage, defineMessages, type IntlShape } from "react-intl";
import {
  PlatformPermission,
  type PlatformRole,
} from "../../../lib/api/generated/model/index.valibot.ts";

const messages = defineMessages({
  "invoices.view": {
    id: "staff.permission.invoicesView",
    defaultMessage: "melihat tagihan",
  },
  "invoices.mark-paid": {
    id: "staff.permission.invoicesMarkPaid",
    defaultMessage: "menandai tagihan lunas",
  },
  "audit.view": {
    id: "staff.permission.auditView",
    defaultMessage: "melihat riwayat aktivitas",
  },
  "tenants.extend": {
    id: "staff.permission.tenantsExtend",
    defaultMessage: "memperpanjang masa coba dan tenggang",
  },
  "tills.view": {
    id: "staff.permission.tillsView",
    defaultMessage: "melihat kondisi perangkat",
  },
  "support-access.request": {
    id: "staff.permission.supportAccessRequest",
    defaultMessage: "meminta akses penjualan",
  },
});
const unknownMessage = defineMessage({
  id: "staff.permission.unknown",
  defaultMessage: "melakukan hal lain yang belum dikenal console ini",
});
const manageMessage = defineMessage({
  id: "staff.permission.manage",
  defaultMessage: "mengelola staf dan peran",
});

/** In the order of the form. */
export const permissionGroups = ["billing", "support", "oversight"] as const;
export type PermissionGroup = (typeof permissionGroups)[number];

const groups: Record<PlatformPermission, PermissionGroup> = {
  "invoices.view": "billing",
  "invoices.mark-paid": "billing",
  "tenants.extend": "billing",
  "tills.view": "support",
  "support-access.request": "support",
  "audit.view": "oversight",
};

export function permissionsOf(group: PermissionGroup): PlatformPermission[] {
  return PlatformPermission.options.filter(
    (permission) => groups[permission] === group,
  );
}

/** Written for the middle of a sentence. */
export function permissionName(
  intl: IntlShape,
  permission: PlatformPermission,
): string {
  return intl.formatMessage(messages[permission]);
}

/** A newer API can add one that the console has no text for. */
export function hasUnknownPermission(
  permissions: PlatformPermission[],
): boolean {
  return permissions.some(
    (permission) => !PlatformPermission.options.includes(permission),
  );
}

export function permissionNames(
  intl: IntlShape,
  permissions: PlatformPermission[],
): string[] {
  const names = PlatformPermission.options
    .filter((permission) => permissions.includes(permission))
    .map((permission) => permissionName(intl, permission));
  return hasUnknownPermission(permissions)
    ? [...names, intl.formatMessage(unknownMessage)]
    : names;
}

/** What a person can do in one role and no longer in the other. */
export function lostPermissionNames(
  intl: IntlShape,
  from: PlatformRole,
  to: PlatformRole,
): string[] {
  const lost = permissionNames(
    intl,
    from.permissions.filter(
      (permission) => !to.permissions.includes(permission),
    ),
  );
  return from.isOwner && !to.isOwner
    ? [...lost, intl.formatMessage(manageMessage)]
    : lost;
}

/**
 * The entry of a payment shows its total, and the dialog of an extension the
 * open invoice, so these need the invoices too.
 */
export function needsInvoices(permission: PlatformPermission): boolean {
  return (
    permission === "invoices.mark-paid" ||
    permission === "audit.view" ||
    permission === "tenants.extend"
  );
}

/** All that a role grants after one tick, in the form of the API. */
export function withPermission(
  granted: PlatformPermission[],
  permission: PlatformPermission,
  isGranted: boolean,
): PlatformPermission[] {
  if (isGranted) return [...granted, permission];
  return granted.filter(
    (other) =>
      other !== permission &&
      !(permission === "invoices.view" && needsInvoices(other)),
  );
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
