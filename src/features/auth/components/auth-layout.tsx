import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import logo from "../../../assets/logo.svg";
import styles from "./auth-layout.module.css";

const copyright = defineMessage<{ year: number }>({
  id: "auth.layout.copyright",
  defaultMessage: "© {year} Lumio",
});

const logoName = defineMessage({
  id: "auth.layout.logo",
  defaultMessage: "Lumio Console",
});

type AuthLayoutProps = {
  /** For content that needs more room than fields, such as a QR code. */
  isWide?: boolean;
  children: ReactNode;
};

export function AuthLayout({ isWide = false, children }: AuthLayoutProps) {
  const intl = useIntl();
  return (
    <div className={styles.page}>
      <main className={`${styles.main} ${isWide ? styles.wide : ""}`}>
        <img
          src={logo}
          alt={intl.formatMessage(logoName)}
          width={56}
          height={56}
          className={styles.logo}
        />
        {children}
      </main>
      <footer className={`lumio-text-caption ${styles.footer}`}>
        <FormattedMessage
          {...copyright}
          values={{ year: new Date().getFullYear() }}
        />
      </footer>
    </div>
  );
}
