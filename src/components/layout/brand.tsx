import { defineMessages, FormattedMessage } from "react-intl";
import logo from "../../assets/logo.svg";
import styles from "./brand.module.css";

const messages = defineMessages({
  lumio: { id: "app.brand.lumio", defaultMessage: "Lumio" },
  console: { id: "app.brand.console", defaultMessage: "Console" },
});

export function Brand() {
  return (
    <p className={styles.brand}>
      <img src={logo} alt="" width={40} height={40} />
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
