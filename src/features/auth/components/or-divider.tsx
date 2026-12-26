import { defineMessage, FormattedMessage } from "react-intl";
import styles from "./or-divider.module.css";

const message = defineMessage({ id: "auth.or", defaultMessage: "atau" });

/** Stands before the other ways to do the same. */
export function OrDivider() {
  return (
    <p className={`lumio-text-caption ${styles.divider}`}>
      <FormattedMessage {...message} />
    </p>
  );
}
