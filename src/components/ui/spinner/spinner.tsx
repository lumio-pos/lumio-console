import { CircleNotchIcon } from "@phosphor-icons/react";
import { defineMessages, useIntl } from "react-intl";
import styles from "./spinner.module.css";

const messages = defineMessages({
  pending: { id: "ui.spinner.pending", defaultMessage: "Memuat" },
});

export function Spinner() {
  const intl = useIntl();
  return (
    <CircleNotchIcon
      role="img"
      aria-label={intl.formatMessage(messages.pending)}
      className={styles.spinner}
    />
  );
}
