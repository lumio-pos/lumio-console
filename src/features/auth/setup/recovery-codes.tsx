import { useQueryClient } from "@tanstack/react-query";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { Button } from "../../../components/ui/button/button.tsx";
import { Checkbox } from "../../../components/ui/checkbox/checkbox.tsx";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { AuthLayout } from "../components/auth-layout.tsx";
import { leaveSignInNotice } from "../sign-in-notice.ts";
import { CopyButton } from "./copy-button.tsx";
import styles from "./recovery-codes.module.css";
import setupStyles from "./setup.module.css";

const messages = defineMessages({
  documentTitle: {
    id: "auth.setup.recoveryCodes.documentTitle",
    defaultMessage: "Simpan kode pemulihan · Lumio Console",
  },
  title: {
    id: "auth.setup.recoveryCodes.title",
    defaultMessage: "Simpan kode pemulihan",
  },
  intro: {
    id: "auth.setup.recoveryCodes.intro",
    defaultMessage:
      "Untuk masuk kalau HP kamu hilang. Daftar ini hanya muncul sekali.",
  },
  copy: {
    id: "auth.setup.recoveryCodes.copy",
    defaultMessage: "Salin semua kode",
  },
  stored: {
    id: "auth.setup.recoveryCodes.stored",
    defaultMessage: "Kode sudah saya simpan di tempat aman",
  },
  openConsole: {
    id: "auth.setup.recoveryCodes.openConsole",
    defaultMessage: "Masuk ke Console",
  },
});

type RecoveryCodesProps = { email: string; codes: string[] };

export function RecoveryCodes({ email, codes }: RecoveryCodesProps) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [isStored, setIsStored] = useState(false);

  // The browser asks before the person leaves. Inside the app only the button
  // leads away from here.
  useBlocker({ enableBeforeUnload: true, shouldBlockFn: () => false });

  function openConsole() {
    // For the guard, which leads to the sign-in when the session of the set-up
    // is over by now or was never there.
    leaveSignInNotice(queryClient, { kind: "account-ready", email });
    // Back must not lead to the set-up again.
    void navigate({ to: "/", replace: true });
  }

  return (
    <AuthLayout isWide>
      <title>{intl.formatMessage(messages.documentTitle)}</title>
      <AuthHeading title={intl.formatMessage(messages.title)}>
        <FormattedMessage {...messages.intro} />
      </AuthHeading>
      <AuthCard>
        {/* A browser sends the page to a translation service without this. */}
        <ul className={`lumio-text-title-m ${styles.codes}`} translate="no">
          {codes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <div>
          <CopyButton text={codes.join("\n")}>
            <FormattedMessage {...messages.copy} />
          </CopyButton>
        </div>
        <div className={setupStyles.section}>
          <Checkbox
            label={intl.formatMessage(messages.stored)}
            value={isStored}
            onChange={setIsStored}
          />
          <Button isFullWidth isDisabled={!isStored} onPress={openConsole}>
            <FormattedMessage {...messages.openConsole} />
          </Button>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
