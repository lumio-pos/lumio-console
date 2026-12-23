import { CircleNotchIcon } from "@phosphor-icons/react";
import { defineMessage, useIntl } from "react-intl";
import styles from "./page-pending.module.css";

const pendingMessage = defineMessage({
  id: "app.pending",
  defaultMessage: "Memuat",
});

/** Stands in for a page that takes long, because of its code or its data. */
export function PagePending() {
  const intl = useIntl();
  return (
    // The same id as on the pages of the shell, whose skip link leads to it.
    <main id="content" tabIndex={-1} className={styles.page}>
      <div role="status">
        <CircleNotchIcon
          role="img"
          aria-label={intl.formatMessage(pendingMessage)}
          className={styles.spinner}
        />
      </div>
    </main>
  );
}
