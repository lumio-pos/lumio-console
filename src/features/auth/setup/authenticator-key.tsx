import { QRCodeSVG } from "qrcode.react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import styles from "./authenticator-key.module.css";
import { CopyButton } from "./copy-button.tsx";
import setupStyles from "./setup.module.css";

const messages = defineMessages({
  title: {
    id: "auth.setup.key.title",
    defaultMessage: "1. Pindai dengan aplikasi autentikator",
  },
  qrCode: {
    id: "auth.setup.key.qrCode",
    defaultMessage: "Kode QR untuk aplikasi autentikator",
  },
  byHand: {
    id: "auth.setup.key.byHand",
    defaultMessage:
      "Misalnya Google Authenticator. Tidak bisa memindai? Ketik kunci ini:",
  },
  copy: { id: "auth.setup.key.copy", defaultMessage: "Salin kunci" },
  onlyLatest: {
    id: "auth.setup.key.onlyLatest",
    defaultMessage:
      "Kode QR ini berganti tiap kali halaman dibuka. Pindaian lama tidak berlaku lagi.",
  },
});

type AuthenticatorKeyProps = {
  titleId: string;
  email: string;
  secret: string;
};

export function AuthenticatorKey({
  titleId,
  email,
  secret,
}: AuthenticatorKeyProps) {
  const intl = useIntl();
  return (
    <div className={setupStyles.section}>
      <h2 id={titleId} className={setupStyles.title}>
        <FormattedMessage {...messages.title} />
      </h2>
      <div className={styles.panel}>
        <QRCodeSVG
          value={`otpauth://totp/Lumio%20Console:${encodeURIComponent(email)}?secret=${secret}&issuer=Lumio%20Console`}
          size={144}
          marginSize={4}
          fgColor="var(--lumio-color-text-primary)"
          aria-label={intl.formatMessage(messages.qrCode)}
          className={styles.qrCode}
        />
        <div className={styles.byHand}>
          <p className={`lumio-text-body-m ${styles.secondary}`}>
            <FormattedMessage {...messages.byHand} />
          </p>
          <div className={styles.keyRow}>
            {/* A browser sends the page to a translation service without this. */}
            <p className={`${setupStyles.title} ${styles.key}`} translate="no">
              {secret.replaceAll(/(.{4})(.{4})(.{4})(.{4})/g, "$1 $2 $3 $4\n")}
            </p>
            <CopyButton text={secret} isIconOnly>
              <FormattedMessage {...messages.copy} />
            </CopyButton>
          </div>
        </div>
      </div>
      <p className={`lumio-text-caption ${styles.secondary}`}>
        <FormattedMessage {...messages.onlyLatest} />
      </p>
    </div>
  );
}
