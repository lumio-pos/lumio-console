import {
  defineMessage,
  defineMessages,
  type IntlShape,
  type MessageDescriptor,
} from "react-intl";
import * as v from "valibot";
import {
  type PlatformAuditEntry,
  PlatformPermission,
} from "../../lib/api/generated/model/index.valibot.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import { lastMoment, midnightInWib } from "../../lib/wib.ts";
import { actionNames } from "./action-names.ts";

// Each part is read on its own: one that a newer API writes in another way is
// left out, and the rest of the sentence stays.
const lenient = <const Schema extends v.GenericSchema>(schema: Schema) =>
  v.fallback(v.optional(schema), undefined);
const text = lenient(v.string());
const permissionList = lenient(v.array(v.string()));
const Changed = lenient(
  v.object({ name: text, roleName: text, permissions: permissionList }),
);
const Details = v.object({
  clientAddress: text,
  factor: lenient(
    v.picklist([
      "totp",
      "recovery_code",
      "passkey",
      "password",
      "code",
      "both",
    ]),
  ),
  firstStep: lenient(v.picklist(["password", "email", "google"])),
  endedPasskeys: lenient(v.number()),
  name: text,
  email: text,
  roleName: text,
  permissions: permissionList,
  total: lenient(v.number()),
  paidOn: lenient(v.pipe(v.string(), v.isoDate())),
  reference: text,
  state: lenient(v.picklist(["trial", "grace"])),
  days: lenient(v.number()),
  endsAt: lenient(v.pipe(v.string(), v.isoTimestamp())),
  reason: text,
  staffName: text,
  expiresAt: lenient(v.pipe(v.string(), v.isoTimestamp())),
  // Null stands for all of them.
  outletName: lenient(v.nullable(v.string())),
  businessDateFrom: lenient(v.pipe(v.string(), v.isoDate())),
  businessDateTo: lenient(v.pipe(v.string(), v.isoDate())),
  receiptNumber: text,
  errorCode: text,
  deviceName: text,
  before: Changed,
  after: Changed,
});

const titles = defineMessages({
  create: { id: "log.entry.create", defaultMessage: "Mengundang {name}" },
  changeRole: {
    id: "log.entry.changeRole",
    defaultMessage: "Mengubah peran {name}",
  },
  rename: { id: "log.entry.rename", defaultMessage: "Mengubah nama {name}" },
  delete: { id: "log.entry.delete", defaultMessage: "Menghapus {name}" },
  sendSetupLink: {
    id: "log.entry.sendSetupLink",
    defaultMessage: "Mengirim link aktivasi ke {name}",
  },
  createRole: {
    id: "log.entry.createRole",
    defaultMessage: "Membuat peran {name}",
  },
  changePermissions: {
    id: "log.entry.changePermissions",
    defaultMessage: "Mengubah izin peran {name}",
  },
  renameRole: {
    id: "log.entry.renameRole",
    defaultMessage: "Mengubah nama peran {name}",
  },
  deleteRole: {
    id: "log.entry.deleteRole",
    defaultMessage: "Menghapus peran {name}",
  },
  markPaid: {
    id: "log.entry.markPaid",
    defaultMessage: "Menandai {number} lunas",
  },
  openSale: {
    id: "log.entry.openSale",
    defaultMessage: "Membuka penjualan {number}",
  },
  openFailedOperation: {
    id: "log.entry.openFailedOperation",
    defaultMessage: "Membuka operasi gagal {code}",
  },
  other: { id: "log.entry.other", defaultMessage: "Kegiatan lain" },
});
const factors = defineMessages({
  totp: { id: "log.factor.totp", defaultMessage: "Kode autentikator" },
  recovery_code: {
    id: "log.factor.recoveryCode",
    defaultMessage: "Kode pemulihan",
  },
  passkey: { id: "log.factor.passkey", defaultMessage: "Passkey" },
  password: { id: "log.factor.password", defaultMessage: "Kata sandi salah" },
  code: { id: "log.factor.code", defaultMessage: "Kode salah" },
  both: { id: "log.factor.both", defaultMessage: "Kata sandi dan kode salah" },
});
const firstSteps = defineMessages({
  password: { id: "log.firstStep.password", defaultMessage: "Kata sandi" },
  email: { id: "log.firstStep.email", defaultMessage: "Kode email" },
  google: { id: "log.firstStep.google", defaultMessage: "Google" },
});
const endedPasskeysMessage = defineMessage<{ count: number }>({
  id: "log.entry.endedPasskeys",
  defaultMessage: "{count, number} passkey dihapus",
});
const permissionNames = defineMessages({
  "invoices.view": {
    id: "log.permission.viewInvoices",
    defaultMessage: "melihat tagihan",
  },
  "invoices.mark-paid": {
    id: "log.permission.markPaid",
    defaultMessage: "menandai tagihan lunas",
  },
  "audit.view": {
    id: "log.permission.viewLog",
    defaultMessage: "melihat riwayat aktivitas",
  },
  "tenants.extend": {
    id: "log.permission.extend",
    defaultMessage: "memperpanjang masa coba dan tenggang",
  },
  "tills.view": {
    id: "log.permission.viewTills",
    defaultMessage: "melihat kondisi perangkat",
  },
  "support-access.request": {
    id: "log.permission.requestAccess",
    defaultMessage: "meminta akses penjualan",
  },
});
const changeMessages = defineMessages<{
  role: { before: string; after: string };
  name: { before: string; after: string };
  added: { permissions: string };
  removed: { permissions: string };
}>({
  role: {
    id: "log.change.role",
    defaultMessage: "Dari {before} jadi {after}",
  },
  name: {
    id: "log.change.name",
    defaultMessage: "Nama dari {before} jadi {after}",
  },
  added: { id: "log.change.added", defaultMessage: "Ditambah: {permissions}" },
  removed: {
    id: "log.change.removed",
    defaultMessage: "Dicabut: {permissions}",
  },
});
const extendMessages = defineMessages<{
  trial: { days: number };
  grace: { days: number };
}>({
  trial: {
    id: "log.entry.extendTrial",
    defaultMessage: "Memperpanjang masa coba {days, number} hari",
  },
  grace: {
    id: "log.entry.extendGrace",
    defaultMessage: "Memperpanjang masa tenggang {days, number} hari",
  },
});
const untilMessage = defineMessage<{ date: string }>({
  id: "log.entry.until",
  defaultMessage: "Sampai {date}",
});
const noPermissionMessage = defineMessage({
  id: "log.entry.noPermission",
  defaultMessage: "Tanpa izin tambahan",
});
const receivedMessage = defineMessage<{ date: string }>({
  id: "log.entry.received",
  defaultMessage: "diterima {date}",
});
const retentionMessage = defineMessage({
  id: "log.entry.retention",
  defaultMessage: "12 bulan setelah toko tidak aktif",
});
const accessMessages = defineMessages<{
  allowed: { name: string; end: string };
  refused: { name: string };
}>({
  allowed: {
    id: "log.entry.accessAllowed",
    defaultMessage: "Untuk {name}, sampai {end}",
  },
  refused: {
    id: "log.entry.accessRefused",
    defaultMessage: "Untuk {name}",
  },
});
const throughAccessMessage = defineMessage({
  id: "log.entry.throughAccess",
  defaultMessage: "Lewat akses dukungan",
});
const allOutletsMessage = defineMessage({
  id: "log.entry.allOutlets",
  defaultMessage: "Semua outlet",
});

/** One entry of the log in words: what was done, and the details below it. */
export function describeEntry(
  intl: IntlShape,
  { action, details, invoiceNumber }: PlatformAuditEntry,
): { title: string; detail?: string } {
  const data = v.parse(Details, details ?? {});
  const { before, after } = data;
  const name = data.name ?? "—";
  const say = (message: MessageDescriptor, values?: Record<string, string>) =>
    intl.formatMessage(message, values);

  function join(...parts: (string | false | undefined)[]) {
    return parts.filter(Boolean).join(" · ") || undefined;
  }

  function permissions(list: string[]) {
    return list
      .map((permission) =>
        v.is(PlatformPermission, permission)
          ? intl.formatMessage(permissionNames[permission])
          : permission,
      )
      .join(", ");
  }

  function allPermissions() {
    if (data.permissions === undefined) return undefined;
    const names = permissions(data.permissions);
    return names === ""
      ? intl.formatMessage(noPermissionMessage)
      : names.charAt(0).toUpperCase() + names.slice(1);
  }

  function changed(key: "role" | "name", from?: string, to?: string) {
    return (
      from !== undefined &&
      to !== undefined &&
      intl.formatMessage(changeMessages[key], { before: from, after: to })
    );
  }

  function outlet() {
    return data.outletName === null
      ? intl.formatMessage(allOutletsMessage)
      : data.outletName;
  }

  function days() {
    const { businessDateFrom: from, businessDateTo: to } = data;
    // One day alone when both are the same.
    return (
      from &&
      to &&
      intl.formatDateTimeRange(midnightInWib(from), midnightInWib(to), {
        dateStyle: "medium",
      })
    );
  }

  function factor() {
    return data.factor && intl.formatMessage(factors[data.factor]);
  }

  switch (action) {
    case "staff.sign_in":
    case "staff.sign_in_failed":
      return {
        title: say(actionNames[action]),
        detail: join(
          data.firstStep && intl.formatMessage(firstSteps[data.firstStep]),
          factor(),
          data.endedPasskeys !== undefined &&
            intl.formatMessage(endedPasskeysMessage, {
              count: data.endedPasskeys,
            }),
          data.clientAddress,
        ),
      };
    case "staff.sign_out":
      return { title: say(actionNames[action]) };
    case "staff.set_up":
      return {
        title: say(actionNames[action]),
        detail: join(factor(), data.clientAddress),
      };
    case "staff.create_passkey":
    case "staff.delete_passkey":
    case "staff.link_google":
      return { title: say(actionNames[action]), detail: data.clientAddress };
    case "staff.create":
    case "staff.delete":
      return {
        title: say(action === "staff.create" ? titles.create : titles.delete, {
          name,
        }),
        detail: join(data.email, data.roleName),
      };
    case "staff.update": {
      const role = changed("role", before?.roleName, after?.roleName);
      const isNameAlone = !role && after?.name !== undefined;
      return {
        title: say(isNameAlone ? titles.rename : titles.changeRole, { name }),
        detail: join(role, changed("name", before?.name, after?.name)),
      };
    }
    case "staff.send_setup_link":
      return { title: say(titles.sendSetupLink, { name }), detail: data.email };
    case "staff.owner_link":
      return { title: say(actionNames[action]), detail: data.email };
    case "role.create":
    case "role.delete":
      return {
        title: say(
          action === "role.create" ? titles.createRole : titles.deleteRole,
          {
            name,
          },
        ),
        detail: allPermissions(),
      };
    case "role.update": {
      const old = before?.permissions ?? [];
      const now = after?.permissions ?? [];
      const added = now.filter((permission) => !old.includes(permission));
      const removed = old.filter((permission) => !now.includes(permission));
      const isNameAlone =
        after?.permissions === undefined && after?.name !== undefined;
      return {
        title: say(isNameAlone ? titles.renameRole : titles.changePermissions, {
          name,
        }),
        detail: join(
          added.length > 0 &&
            intl.formatMessage(changeMessages.added, {
              permissions: permissions(added),
            }),
          removed.length > 0 &&
            intl.formatMessage(changeMessages.removed, {
              permissions: permissions(removed),
            }),
          changed("name", before?.name, after?.name),
        ),
      };
    }
    case "invoice.mark_paid":
      return {
        title: invoiceNumber
          ? say(titles.markPaid, { number: invoiceNumber })
          : say(actionNames[action]),
        detail: join(
          data.total !== undefined && formatRupiah(data.total),
          data.paidOn &&
            intl.formatMessage(receivedMessage, {
              date: intl.formatDate(midnightInWib(data.paidOn), {
                dateStyle: "medium",
              }),
            }),
          data.reference,
        ),
      };
    case "tenant.extend":
      return {
        title:
          data.state && data.days !== undefined
            ? intl.formatMessage(extendMessages[data.state], {
                days: data.days,
              })
            : say(actionNames[action]),
        detail: join(
          data.endsAt &&
            intl.formatMessage(untilMessage, {
              date: intl.formatDate(lastMoment(data.endsAt), {
                dateStyle: "medium",
              }),
            }),
          data.reason,
        ),
      };
    case "tenant.suspend":
    case "tenant.unsuspend":
      return { title: say(actionNames[action]), detail: data.reason };
    case "tenant.deleted":
      return {
        title: say(actionNames[action]),
        detail: intl.formatMessage(retentionMessage),
      };
    case "support_access.request":
      return { title: say(actionNames[action]), detail: data.reason };
    case "support_access.allow":
      return {
        title: say(actionNames[action]),
        detail:
          data.staffName &&
          data.expiresAt &&
          intl.formatMessage(accessMessages.allowed, {
            name: data.staffName,
            end: `${intl.formatDate(data.expiresAt, { dateStyle: "medium" })}, ${intl.formatTime(data.expiresAt, { timeStyle: "short" })}`,
          }),
      };
    case "support_access.refuse":
      return {
        title: say(actionNames[action]),
        detail:
          data.staffName &&
          intl.formatMessage(accessMessages.refused, { name: data.staffName }),
      };
    case "support_access.end":
      return { title: say(actionNames[action]) };
    case "support_access.list_sales":
      return {
        title: say(actionNames[action]),
        detail: [outlet(), days()].filter(Boolean).join(", ") || undefined,
      };
    case "support_access.open_sale":
      return {
        title: data.receiptNumber
          ? say(titles.openSale, { number: data.receiptNumber })
          : say(actionNames[action]),
        detail: intl.formatMessage(throughAccessMessage),
      };
    case "support_access.list_failed_operations":
      return { title: say(actionNames[action]), detail: outlet() };
    case "support_access.open_failed_operation":
      return {
        title: data.errorCode
          ? say(titles.openFailedOperation, { code: data.errorCode })
          : say(actionNames[action]),
        detail: join(data.deviceName, outlet()),
      };
    default:
      return { title: say(titles.other), detail: action };
  }
}
