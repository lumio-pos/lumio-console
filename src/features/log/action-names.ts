import { defineMessages } from "react-intl";

/** What each action is called, in the filter and in the rows. */
export const actionNames = defineMessages({
  "staff.sign_in": {
    id: "log.action.signIn",
    defaultMessage: "Masuk ke console",
  },
  "staff.sign_in_failed": {
    id: "log.action.signInFailed",
    defaultMessage: "Gagal masuk",
  },
  "staff.sign_out": {
    id: "log.action.signOut",
    defaultMessage: "Keluar dari console",
  },
  "staff.set_up": {
    id: "log.action.setUp",
    defaultMessage: "Mengaktifkan akun",
  },
  "staff.create_passkey": {
    id: "log.action.createPasskey",
    defaultMessage: "Menambah passkey",
  },
  "staff.delete_passkey": {
    id: "log.action.deletePasskey",
    defaultMessage: "Menghapus passkey",
  },
  "staff.link_google": {
    id: "log.action.linkGoogle",
    defaultMessage: "Menghubungkan akun Google",
  },
  "staff.create": {
    id: "log.action.create",
    defaultMessage: "Mengundang staf",
  },
  "staff.update": {
    id: "log.action.update",
    defaultMessage: "Mengubah data staf",
  },
  "staff.delete": { id: "log.action.delete", defaultMessage: "Menghapus staf" },
  "staff.send_setup_link": {
    id: "log.action.sendSetupLink",
    defaultMessage: "Mengirim link aktivasi",
  },
  "staff.owner_link": {
    id: "log.action.ownerLink",
    defaultMessage: "Membuat link Owner",
  },
  "role.create": {
    id: "log.action.createRole",
    defaultMessage: "Membuat peran",
  },
  "role.update": {
    id: "log.action.updateRole",
    defaultMessage: "Mengubah peran",
  },
  "role.delete": {
    id: "log.action.deleteRole",
    defaultMessage: "Menghapus peran",
  },
  "invoice.mark_paid": {
    id: "log.action.markPaid",
    defaultMessage: "Menandai tagihan lunas",
  },
  "tenant.extend": {
    id: "log.action.extendShop",
    defaultMessage: "Memperpanjang toko",
  },
  "tenant.suspend": {
    id: "log.action.suspendShop",
    defaultMessage: "Membekukan toko",
  },
  "tenant.unsuspend": {
    id: "log.action.unsuspendShop",
    defaultMessage: "Mengaktifkan lagi toko",
  },
  "tenant.deleted": {
    id: "log.action.shopDeleted",
    defaultMessage: "Menghapus data toko",
  },
  "support_access.request": {
    id: "log.action.requestAccess",
    defaultMessage: "Meminta akses penjualan",
  },
  "support_access.allow": {
    id: "log.action.allowAccess",
    defaultMessage: "Mengizinkan akses dukungan",
  },
  "support_access.refuse": {
    id: "log.action.refuseAccess",
    defaultMessage: "Menolak akses dukungan",
  },
  "support_access.end": {
    id: "log.action.endAccess",
    defaultMessage: "Mengakhiri akses dukungan",
  },
  "support_access.list_sales": {
    id: "log.action.listSales",
    defaultMessage: "Membuka daftar penjualan",
  },
  "support_access.open_sale": {
    id: "log.action.openSale",
    defaultMessage: "Membuka penjualan",
  },
  "support_access.list_failed_operations": {
    id: "log.action.listFailedOperations",
    defaultMessage: "Membuka daftar operasi gagal",
  },
  "support_access.open_failed_operation": {
    id: "log.action.openFailedOperation",
    defaultMessage: "Membuka operasi gagal",
  },
});
