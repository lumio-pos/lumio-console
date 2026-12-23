import { HouseIcon } from "@phosphor-icons/react";
import { defineMessages } from "react-intl";
import type { SidebarItem } from "../components/layout/sidebar.tsx";

const messages = defineMessages({
  home: { id: "app.navigation.home", defaultMessage: "Beranda" },
});

/**
 * The menu. A page adds its entry here, with the rule for who may open it. The
 * first entry is open to every role, because a closed page leads to it.
 */
export const navigation: SidebarItem[] = [
  { to: "/", icon: HouseIcon, name: messages.home, canOpen: () => true },
];
