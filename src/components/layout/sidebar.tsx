import { type Icon, SignOutIcon } from "@phosphor-icons/react";
import { Link, type LinkProps } from "@tanstack/react-router";
import {
  defineMessages,
  FormattedMessage,
  type MessageDescriptor,
  useIntl,
} from "react-intl";
import type { PlatformSession } from "../../lib/api/generated/model/index.valibot.ts";
import { Button } from "../ui/button/button.tsx";
import styles from "./sidebar.module.css";

const messages = defineMessages({
  brand: { id: "app.sidebar.brand", defaultMessage: "Lumio Console" },
  navigation: { id: "app.sidebar.navigation", defaultMessage: "Menu utama" },
  signOut: { id: "app.sidebar.signOut", defaultMessage: "Keluar" },
});

export type SidebarItem = {
  to: LinkProps["to"];
  icon: Icon;
  name: MessageDescriptor;
  /** Who sees the entry. The API checks every request by itself. */
  canOpen: (session: PlatformSession) => boolean;
};

type SidebarProps = {
  items: SidebarItem[];
  session: PlatformSession;
  isSigningOut: boolean;
  onSignOut: () => void;
};

export function Sidebar({
  items,
  session,
  isSigningOut,
  onSignOut,
}: SidebarProps) {
  const intl = useIntl();
  return (
    <header className={styles.sidebar}>
      <p className={`lumio-text-title-l ${styles.brand} ${styles.singleLine}`}>
        <FormattedMessage {...messages.brand} />
      </p>
      <nav
        aria-label={intl.formatMessage(messages.navigation)}
        className={styles.navigation}
      >
        <ul className={styles.items}>
          {items
            .filter(({ canOpen }) => canOpen(session))
            .map(({ to, icon: ItemIcon, name }) => (
              <li key={to}>
                <Link
                  to={to}
                  // Firefox keeps :active, and so the pressed look, after a link
                  // is dragged.
                  draggable={false}
                  className={`lumio-text-body-m ${styles.item}`}
                >
                  <ItemIcon aria-hidden className={styles.icon} />
                  <FormattedMessage {...name} />
                </Link>
              </li>
            ))}
        </ul>
      </nav>
      <div className={styles.user}>
        <span aria-hidden className={`lumio-text-caption ${styles.avatar}`}>
          {initials(session.name)}
        </span>
        <div className={styles.who}>
          <p
            title={session.name}
            className={`lumio-text-body-m ${styles.singleLine}`}
          >
            {session.name}
          </p>
          <p
            title={session.role.name}
            className={`lumio-text-caption ${styles.singleLine} ${styles.secondary}`}
          >
            {session.role.name}
          </p>
        </div>
        <Button
          variant="ghost"
          size="small"
          icon={<SignOutIcon />}
          isIconOnly
          isPending={isSigningOut}
          onPress={onSignOut}
        >
          <FormattedMessage {...messages.signOut} />
        </Button>
      </div>
    </header>
  );
}

/** Of the first and the last word. */
function initials(name: string): string {
  const words = name.split(" ");
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends
    .map((word) => [...word][0])
    .join("")
    .toUpperCase();
}
