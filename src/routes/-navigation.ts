import {
  ClockCounterClockwiseIcon,
  KeyIcon,
  ReceiptIcon,
  StorefrontIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { defineMessages } from "react-intl";
import type { SidebarItem } from "../components/layout/sidebar.tsx";
import { canReadLog } from "../features/log/can-read-log.ts";

const messages = defineMessages({
  shops: { id: "app.navigation.shops", defaultMessage: "Toko" },
  invoices: { id: "app.navigation.invoices", defaultMessage: "Tagihan" },
  staff: { id: "app.navigation.staff", defaultMessage: "Staf" },
  roles: { id: "app.navigation.roles", defaultMessage: "Peran" },
  log: { id: "app.navigation.log", defaultMessage: "Riwayat aktivitas" },
});

/**
 * The menu. A page adds its entry here, with the rule for who may open it. The
 * first entry is open to every role, because a closed page leads to it.
 */
export const navigation: SidebarItem[] = [
  {
    to: "/shops",
    icon: StorefrontIcon,
    name: messages.shops,
    canOpen: () => true,
  },
  {
    to: "/invoices",
    icon: ReceiptIcon,
    name: messages.invoices,
    canOpen: ({ permissions }) => permissions.includes("invoices.view"),
  },
  {
    to: "/staff",
    icon: UsersIcon,
    name: messages.staff,
    canOpen: ({ role }) => role.isOwner,
  },
  {
    to: "/roles",
    icon: KeyIcon,
    name: messages.roles,
    canOpen: ({ role }) => role.isOwner,
  },
  {
    to: "/log",
    icon: ClockCounterClockwiseIcon,
    name: messages.log,
    canOpen: canReadLog,
  },
];
