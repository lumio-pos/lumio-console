import { type Icon, SignOutIcon } from "@phosphor-icons/react";
import { Link, type LinkProps } from "@tanstack/react-router";
import {
  defineMessages,
  FormattedMessage,
  type MessageDescriptor,
  useIntl,
} from "react-intl";
import { VisuallyHidden } from "react-aria-components";
import type { PlatformSession } from "../../lib/api/generated/model/index.valibot.ts";
import { Avatar } from "../ui/avatar/avatar.tsx";
import { Button } from "../ui/button/button.tsx";
import { Brand } from "./brand.tsx";
import styles from "./sidebar.module.css";

const messages = defineMessages({
  navigation: { id: "app.sidebar.navigation", defaultMessage: "Menu utama" },
  passkeys: { id: "app.sidebar.passkeys", defaultMessage: "Buka passkey-mu" },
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
      <div className={styles.brand}>
        <Brand />
      </div>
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
        <Link to="/passkeys" draggable={false} className={styles.account}>
          <Avatar name={session.name} />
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
          <VisuallyHidden>
            <FormattedMessage {...messages.passkeys} />
          </VisuallyHidden>
        </Link>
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
