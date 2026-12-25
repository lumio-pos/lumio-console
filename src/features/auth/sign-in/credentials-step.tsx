import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useId, useRef } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { Button } from "../../../components/ui/button/button.tsx";
import { PasswordField } from "../../../components/ui/password-field/password-field.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import type { PlatformSessionCreate } from "../../../lib/api/generated/model/index.valibot.ts";
import formStyles from "../components/auth-form.module.css";
import { AuthHeading } from "../components/auth-heading.tsx";
import type { SignInNotice } from "../sign-in-notice.ts";
import { emailField, passwordField } from "../validation.ts";
import styles from "./sign-in-page.module.css";

const messages = defineMessages({
  title: { id: "auth.signIn.title", defaultMessage: "Masuk ke Console" },
  intro: {
    id: "auth.signIn.intro",
    defaultMessage: "Khusus tim Lumio. Pemilik toko masuk lewat back office.",
  },
  email: { id: "auth.signIn.email", defaultMessage: "Email" },
  emailPlaceholder: {
    id: "auth.signIn.emailPlaceholder",
    defaultMessage: "nama@lumiopos.com",
  },
  password: { id: "auth.signIn.password", defaultMessage: "Kata sandi" },
  passwordPlaceholder: {
    id: "auth.signIn.passwordPlaceholder",
    defaultMessage: "Kata sandi console",
  },
  passwordName: {
    id: "auth.signIn.passwordName",
    defaultMessage: "kata sandi",
  },
  next: { id: "auth.signIn.next", defaultMessage: "Lanjut" },
  newLink: {
    id: "auth.signIn.newLink",
    defaultMessage: "Lupa kata sandi? Minta Owner kirim link baru.",
  },
});
const noticeMessages = defineMessages({
  "session-ended": {
    id: "auth.signIn.notice.sessionEnded",
    defaultMessage: "Sesimu berakhir. Masuk lagi untuk lanjut.",
  },
  "account-ready": {
    id: "auth.signIn.notice.accountReady",
    // The code of the set-up counts as used, so the API refuses it here.
    defaultMessage:
      "Akunmu aktif. Tunggu kode berikutnya di aplikasi autentikator, lalu masuk dengan kata sandi barumu.",
  },
});

const noticeTones = {
  "session-ended": "neutral",
  "account-ready": "success",
} as const;

export type Credentials = Omit<PlatformSessionCreate, "code">;

type CredentialsStepProps = {
  /** Empty when nobody knows it yet. */
  email: string;
  notice: SignInNotice | undefined;
  onNext: (credentials: Credentials) => void;
};

/** The first page of the sign-in. It calls nothing. */
export function CredentialsStep({
  email,
  notice,
  onNext,
}: CredentialsStepProps) {
  const intl = useIntl();
  const introId = useId();
  const noticeId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const schema = v.object({
    email: emailField(intl),
    password: passwordField(intl),
  });
  const form = useForm({
    defaultValues: { email, password: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: ({ value }) => onNext(v.parse(schema, value)),
  });

  const isEmailKnown = email !== "";
  // The focus skips the heading, so a screen reader reads its text here.
  const describedBy = notice ? noticeId : introId;

  return (
    <>
      <AuthHeading
        title={intl.formatMessage(messages.title)}
        introId={introId}
        banner={
          notice && (
            <StatusBanner id={noticeId} tone={noticeTones[notice.kind]}>
              <FormattedMessage {...noticeMessages[notice.kind]} />
            </StatusBanner>
          )
        }
      >
        <FormattedMessage {...messages.intro} />
      </AuthHeading>
      <form
        ref={formRef}
        // A script, for example of a password manager, can submit past onSubmit.
        // Outside a <dialog> this method sends what was typed nowhere.
        method="dialog"
        className={formStyles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className={formStyles.fields}>
          <form.Field name="email">
            {(field) => (
              <TextField
                label={intl.formatMessage(messages.email)}
                type="email"
                autoComplete="username"
                placeholder={intl.formatMessage(messages.emailPlaceholder)}
                autoFocus={!isEmailKnown}
                aria-describedby={isEmailKnown ? undefined : describedBy}
                {...fieldProps(field)}
              />
            )}
          </form.Field>
          <form.Field name="password">
            {(field) => (
              <PasswordField
                label={intl.formatMessage(messages.password)}
                passwordName={intl.formatMessage(messages.passwordName)}
                autoComplete="current-password"
                placeholder={intl.formatMessage(messages.passwordPlaceholder)}
                autoFocus={isEmailKnown}
                aria-describedby={isEmailKnown ? describedBy : undefined}
                {...fieldProps(field)}
              />
            )}
          </form.Field>
        </div>
        <Button type="submit" isFullWidth>
          <FormattedMessage {...messages.next} />
        </Button>
      </form>
      <p className={`lumio-text-caption ${styles.caption}`}>
        <FormattedMessage {...messages.newLink} />
      </p>
    </>
  );
}
