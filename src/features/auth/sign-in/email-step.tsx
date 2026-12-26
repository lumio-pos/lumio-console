import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";
import googleLogo from "../../../assets/google.svg";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { Button } from "../../../components/ui/button/button.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import { startPlatformEmailSignIn } from "../../../lib/api/generated/endpoints.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import { AuthCard } from "../components/auth-card.tsx";
import formStyles from "../components/auth-form.module.css";
import { AuthHeading } from "../components/auth-heading.tsx";
import { OrDivider } from "../components/or-divider.tsx";
import { canUsePasskeys } from "../passkeys/credential.ts";
import { emailField } from "../validation.ts";
import styles from "./email-step.module.css";
import { goToGoogle } from "./google.ts";
import { type FirstPageNotice, SignInBanner } from "./notice-banner.tsx";
import { firstClickOnly } from "./second-click.ts";

const messages = defineMessages({
  title: { id: "auth.signIn.title", defaultMessage: "Masuk ke Console" },
  email: { id: "auth.signIn.email", defaultMessage: "Email" },
  emailPlaceholder: {
    id: "auth.signIn.emailPlaceholder",
    defaultMessage: "nama@lumiopos.com",
  },
  send: { id: "auth.signIn.sendCode", defaultMessage: "Kirim kode" },
  google: {
    id: "auth.signIn.useGoogle",
    defaultMessage: "Masuk dengan Google",
  },
  passkey: {
    id: "auth.signIn.usePasskey",
    defaultMessage: "Masuk dengan passkey",
  },
});

type EmailStepProps = {
  /** Empty when nobody knows it yet. */
  email: string;
  notice: FirstPageNotice | undefined;
  failure: Error | null;
  isGoogleOn: boolean;
  /** Takes away what went wrong before. */
  onTry: () => void;
  onFailure: (failure: Error) => void;
  /** The API has answered, which says nothing about the address. */
  onSent: (email: string) => void;
  onGoogleFailure: (failure: Error) => void;
  /** Ends when the person is signed in, or `failure` or `notice` says why not. */
  onPasskey: () => Promise<void>;
};

/** The first page of the sign-in. */
export function EmailStep({
  email,
  notice,
  failure,
  isGoogleOn,
  onTry,
  onFailure,
  onSent,
  onGoogleFailure,
  onPasskey,
}: EmailStepProps) {
  const intl = useIntl();
  const router = useRouter();
  const noticeId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  // Not isSubmitting of the form: that is also true while the email is only
  // checked.
  const [sending, setSending] = useState<"email" | "google" | "passkey" | null>(
    null,
  );
  const isSending = sending !== null;
  const isWaiting = Boolean(useWaitMinutes(failure));
  const schema = v.object({ email: emailField(intl) });
  const form = useForm({
    defaultValues: { email },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value }) => {
      const typed = v.parse(schema, value);
      onTry();
      setSending("email");
      try {
        await startPlatformEmailSignIn(typed);
        onSent(typed.email);
      } catch (error) {
        onFailure(error as Error);
        // The button had the focus, and a wait disables it.
        emailRef.current?.focus();
      } finally {
        setSending(null);
      }
    },
  });

  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  async function leaveForGoogle() {
    if (isSending) return;
    onTry();
    setSending("google");
    try {
      // The page stays as it is until the one of Google shows.
      await goToGoogle(
        // After Back this page can stay in sight until the next one shows.
        () =>
          isOpen.current &&
          router.state.location.pathname.startsWith("/sign-in"),
      );
    } catch (error) {
      onGoogleFailure(error as Error);
      emailRef.current?.focus();
    } finally {
      setSending(null);
    }
  }

  async function signInWithPasskey() {
    if (isSending) return;
    setSending("passkey");
    await onPasskey();
    setSending(null);
    emailRef.current?.focus();
  }

  const hasPasskeys = canUsePasskeys();
  const isBlocked = (way: typeof sending) =>
    isWaiting || (isSending && sending !== way);
  return (
    <>
      <AuthHeading title={intl.formatMessage(messages.title)} />
      <AuthCard
        banner={
          <SignInBanner failure={failure} notice={notice} id={noticeId} />
        }
      >
        <form
          ref={formRef}
          // A script, for example of a password manager, can submit past onSubmit.
          // Outside a <dialog> this method sends what was typed nowhere.
          method="dialog"
          className={formStyles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (isSending || form.state.isSubmitting) return;
            void form.handleSubmit();
          }}
        >
          <form.Field name="email">
            {(field) => (
              <TextField
                ref={emailRef}
                label={intl.formatMessage(messages.email)}
                type="email"
                autoComplete="username"
                placeholder={intl.formatMessage(messages.emailPlaceholder)}
                autoFocus
                // The focus skips the heading, so a screen reader reads the notice
                // here.
                aria-describedby={notice && !failure ? noticeId : undefined}
                isReadOnly={isSending}
                {...fieldProps(field)}
              />
            )}
          </form.Field>
          <Button
            type="submit"
            isFullWidth
            isPending={sending === "email"}
            isDisabled={isBlocked("email")}
          >
            <FormattedMessage {...messages.send} />
          </Button>
        </form>
        {(isGoogleOn || hasPasskeys) && <OrDivider />}
        {isGoogleOn && (
          <Button
            variant="secondary"
            isFullWidth
            icon={
              <img
                src={googleLogo}
                alt=""
                width={20}
                height={20}
                className={styles.googleLogo}
              />
            }
            isPending={sending === "google"}
            isDisabled={isBlocked("google")}
            onClick={firstClickOnly(() => void leaveForGoogle())}
          >
            <FormattedMessage {...messages.google} />
          </Button>
        )}
        {hasPasskeys && (
          <Button
            variant="secondary"
            isFullWidth
            isPending={sending === "passkey"}
            isDisabled={isBlocked("passkey")}
            onClick={firstClickOnly(() => void signInWithPasskey())}
          >
            <FormattedMessage {...messages.passkey} />
          </Button>
        )}
      </AuthCard>
    </>
  );
}
