import { ReceiptIcon, StorefrontIcon } from "@phosphor-icons/react";
import { defineMessages } from "react-intl";
import type { SidebarItem } from "../components/layout/sidebar.tsx";

const messages = defineMessages({
  shops: { id: "app.navigation.shops", defaultMessage: "Toko" },
  invoices: { id: "app.navigation.invoices", defaultMessage: "Tagihan" },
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
];
