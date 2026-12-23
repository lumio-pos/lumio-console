import type { ReactNode } from "react";
import { defineMessage, FormattedMessage } from "react-intl";
import styles from "./auth-layout.module.css";

const brandMessage = defineMessage({
  id: "auth.layout.brand",
  defaultMessage: "Lumio Console",
});

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.page}>
      <header className={`lumio-text-title-l ${styles.brand}`}>
        <FormattedMessage {...brandMessage} />
      </header>
      <main className={styles.form}>{children}</main>
    </div>
  );
}
