import { defineMessages, FormattedMessage } from "react-intl";
import logo from "../../assets/logo.svg";
import styles from "./brand.module.css";

const messages = defineMessages({
  lumio: { id: "app.brand.lumio", defaultMessage: "Lumio" },
  console: { id: "app.brand.console", defaultMessage: "Console" },
});

/** One line for the header of a page, or two for the sidebar. */
export function Brand({ isStacked = false }: { isStacked?: boolean }) {
  const logoSize = isStacked ? 40 : 32;
  return (
    <p className={`${styles.brand} ${isStacked ? styles.stacked : ""}`}>
      <img src={logo} alt="" width={logoSize} height={logoSize} />
      <span className={styles.name}>
        <span className="lumio-text-title-l">
          <FormattedMessage {...messages.lumio} />
        </span>{" "}
        <span className={`lumio-text-caption ${styles.console}`}>
          <FormattedMessage {...messages.console} />
        </span>
      </span>
    </p>
  );
}
