import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { CodeField } from "../../../components/ui/code-field/code-field.tsx";
import { PasswordField } from "../../../components/ui/password-field/password-field.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import { createPlatformSession } from "../../../lib/api/generated/endpoints.ts";
import { ApiError } from "../../../lib/api/request.ts";
import formStyles from "../components/auth-form.module.css";
import { AuthHeading } from "../components/auth-heading.tsx";
import { AuthLayout } from "../components/auth-layout.tsx";
import { fieldProps } from "../field-props.ts";
import { focusFirstInvalidField } from "../focus-field.ts";
import { leaveSignIn, startSession, useLeaveWhenSignedIn } from "../session.ts";
import { useSignInNotice } from "../sign-in-notice.ts";
import {
  appCodeField,
  emailField,
  passwordField,
  recoveryCodeField,
} from "../validation.ts";
import styles from "./sign-in-page.module.css";

const messages = defineMessages({
  documentTitle: {
    id: "auth.signIn.documentTitle",
    defaultMessage: "Masuk · Lumio Console",
  },
  title: { id: "auth.signIn.title", defaultMessage: "Masuk ke Lumio Console" },
  intro: {
    id: "auth.signIn.intro",
    defaultMessage: "Khusus untuk tim Lumio.",
  },
  email: { id: "auth.signIn.email", defaultMessage: "Email" },
  password: { id: "auth.signIn.password", defaultMessage: "Kata sandi" },
  passwordName: {
    id: "auth.signIn.passwordName",
    defaultMessage: "kata sandi",
  },
  submit: { id: "auth.signIn.submit", defaultMessage: "Masuk" },
  newLink: {
    id: "auth.signIn.newLink",
    defaultMessage:
      "Lupa kata sandi atau ganti ponsel? Minta Owner konsol mengirim link baru.",
  },
  sessionEnded: {
    id: "auth.signIn.notice.sessionEnded",
    defaultMessage: "Sesi berakhir. Silakan masuk lagi.",
  },
  // The API gives one answer for every cause, so the text has to fit them all.
  refused: {
    id: "auth.signIn.refused",
    defaultMessage:
      "Belum bisa masuk. Cek email, kata sandi, dan kodenya. Tiap kode hanya bisa dipakai sekali, dan kode baru muncul di aplikasi tiap 30 detik. Setelah beberapa kali gagal, akun terkunci 15 menit.",
  },
});
const codeMessages = defineMessages({
  app: {
    id: "auth.signIn.appCode",
    defaultMessage: "Kode 6 angka dari aplikasi autentikator",
  },
  recovery: {
    id: "auth.signIn.recoveryCode",
    defaultMessage: "Kode pemulihan",
  },
  recoveryDescription: {
    id: "auth.signIn.recoveryCode.description",
    defaultMessage: "Setelah dipakai masuk, kode ini tidak berlaku lagi.",
  },
  useApp: {
    id: "auth.signIn.useAppCode",
    defaultMessage: "Pakai kode dari aplikasi",
  },
  useRecovery: {
    id: "auth.signIn.useRecoveryCode",
    defaultMessage: "Pakai kode pemulihan",
  },
});

/** After these the person writes the password and the code again. */
const writeAgainCodes = ["E-700001", "E-100007", "E-110009"] as const;

export function SignInPage() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const router = useRouter();
  const notice = useSignInNotice();
  const noticeId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [isNoticeShown, setIsNoticeShown] = useState(notice !== undefined);
  const [failure, setFailure] = useState<Error | null>(null);
  // Not isSubmitting of the form: that is also true while the fields are only
  // checked, and would hide a shown password when the person has to correct it.
  const [isSending, setIsSending] = useState(false);
  // After a try only its answer opens the app. A session of somebody else in
  // this browser must not take the place of a refusal.
  const [hasTried, setHasTried] = useState(false);
  // Null until the person swaps the field. A swapped field takes the focus.
  const [chosenCode, setChosenCode] = useState<"app" | "recovery" | null>(null);
  const isRecoveryCode = chosenCode === "recovery";

  const schema = v.object({
    email: emailField(intl),
    password: passwordField(intl),
    code: isRecoveryCode ? recoveryCodeField(intl) : appCodeField(intl),
  });
  const form = useForm({
    defaultValues: { email: notice?.email ?? "", password: "", code: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value, formApi }) => {
      setHasTried(true);
      setIsSending(true);
      try {
        const { result } = await createPlatformSession(value);
        startSession(queryClient, result);
        // Left with the Back button while the request was open.
        if (formRef.current === null) return;
        await leaveSignIn(router);
      } catch (error) {
        setFailure(error as Error);
        if (
          error instanceof ApiError &&
          writeAgainCodes.some((code) => error.hasCode(code))
        ) {
          formApi.reset(
            { ...value, password: "", code: "" },
            { keepDefaultValues: true },
          );
          passwordRef.current?.focus();
        }
      } finally {
        setIsSending(false);
      }
    },
  });
  useLeaveWhenSignedIn({ enabled: notice === undefined && !hasTried });

  function swapCode() {
    setChosenCode(isRecoveryCode ? "app" : "recovery");
    form.reset({ ...form.state.values, code: "" }, { keepDefaultValues: true });
  }

  const isRefused = failure instanceof ApiError && failure.hasCode("E-700001");

  return (
    <AuthLayout>
      <title>{intl.formatMessage(messages.documentTitle)}</title>
      <AuthHeading
        title={intl.formatMessage(messages.title)}
        banner={
          isNoticeShown ? (
            <StatusBanner id={noticeId} tone="warning">
              <FormattedMessage {...messages.sessionEnded} />
            </StatusBanner>
          ) : isRefused ? (
            <StatusBanner tone="error">
              <FormattedMessage {...messages.refused} />
            </StatusBanner>
          ) : (
            <FailureBanner error={failure} />
          )
        }
      >
        <FormattedMessage {...messages.intro} />
      </AuthHeading>
      <form
        ref={formRef}
        className={formStyles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (form.state.isSubmitting) return;
          setIsNoticeShown(false);
          setFailure(null);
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
                {...fieldProps(field)}
                isReadOnly={isSending}
              />
            )}
          </form.Field>
          <form.Field name="password">
            {(field) => (
              <PasswordField
                ref={passwordRef}
                label={intl.formatMessage(messages.password)}
                passwordName={intl.formatMessage(messages.passwordName)}
                autoComplete="current-password"
                autoFocus={notice !== undefined}
                aria-describedby={isNoticeShown ? noticeId : undefined}
                {...fieldProps(field)}
                isReadOnly={isSending}
              />
            )}
          </form.Field>
          <form.Field name="code">
            {(field) =>
              isRecoveryCode ? (
                <TextField
                  label={intl.formatMessage(codeMessages.recovery)}
                  description={intl.formatMessage(
                    codeMessages.recoveryDescription,
                  )}
                  autoComplete="off"
                  autoFocus
                  {...fieldProps(field)}
                  isReadOnly={isSending}
                />
              ) : (
                <CodeField
                  label={intl.formatMessage(codeMessages.app)}
                  autoFocus={chosenCode !== null}
                  {...fieldProps(field)}
                  isReadOnly={isSending}
                />
              )
            }
          </form.Field>
          <div className={styles.swapCode}>
            <Button
              variant="ghost"
              size="small"
              isDisabled={isSending}
              onPress={swapCode}
            >
              <FormattedMessage
                {...(isRecoveryCode
                  ? codeMessages.useApp
                  : codeMessages.useRecovery)}
              />
            </Button>
          </div>
        </div>
        <Button type="submit" isFullWidth isPending={isSending}>
          <FormattedMessage {...messages.submit} />
        </Button>
      </form>
      <p className={`lumio-text-body-m ${styles.newLink}`}>
        <FormattedMessage {...messages.newLink} />
      </p>
    </AuthLayout>
  );
}
