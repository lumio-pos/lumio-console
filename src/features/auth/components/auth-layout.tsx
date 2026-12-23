import type { ReactNode } from "react";
import { defineMessage, FormattedMessage } from "react-intl";
import { Brand } from "../../../components/layout/brand.tsx";
import styles from "./auth-layout.module.css";

const copyright = defineMessage<{ year: number }>({
  id: "auth.layout.copyright",
  defaultMessage: "© {year} Lumio",
});

type AuthLayoutProps = {
  /** For content that needs more room than fields, such as a QR code. */
  isWide?: boolean;
  children: ReactNode;
};

export function AuthLayout({ isWide = false, children }: AuthLayoutProps) {
  return (
    <div className={styles.page}>
      <header>
        <Brand />
      </header>
      <main className={`${styles.card} ${isWide ? styles.wide : ""}`}>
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
