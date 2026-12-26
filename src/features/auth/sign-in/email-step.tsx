import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useId, useRef, useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { Button } from "../../../components/ui/button/button.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import { startPlatformEmailSignIn } from "../../../lib/api/generated/endpoints.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import { AuthCard } from "../components/auth-card.tsx";
import formStyles from "../components/auth-form.module.css";
import { AuthHeading } from "../components/auth-heading.tsx";
import { emailField } from "../validation.ts";
import { type FirstPageNotice, NoticeBanner } from "./notice-banner.tsx";

const messages = defineMessages({
  title: { id: "auth.signIn.title", defaultMessage: "Masuk ke Console" },
  email: { id: "auth.signIn.email", defaultMessage: "Email" },
  emailPlaceholder: {
    id: "auth.signIn.emailPlaceholder",
    defaultMessage: "nama@lumiopos.com",
  },
  send: { id: "auth.signIn.sendCode", defaultMessage: "Kirim kode" },
});

type EmailStepProps = {
  /** Empty when nobody knows it yet. */
  email: string;
  notice: FirstPageNotice | undefined;
  failure: Error | null;
  onFailure: (failure: Error | null) => void;
  /** The API has answered, which says nothing about the address. */
  onSent: (email: string) => void;
};

/** The first page of the sign-in. */
export function EmailStep({
  email,
  notice,
  failure,
  onFailure,
  onSent,
}: EmailStepProps) {
  const intl = useIntl();
  const noticeId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  // Not isSubmitting of the form: that is also true while the email is only
  // checked.
  const [isSending, setIsSending] = useState(false);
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
      onFailure(null);
      setIsSending(true);
      try {
        await startPlatformEmailSignIn(typed);
        onSent(typed.email);
      } catch (error) {
        onFailure(error as Error);
        // The button had the focus, and a wait disables it.
        emailRef.current?.focus();
      } finally {
        setIsSending(false);
      }
    },
  });

  return (
    <>
      <AuthHeading title={intl.formatMessage(messages.title)} />
      <AuthCard
        banner={
          failure ? (
            <FailureBanner error={failure} />
          ) : (
            notice && <NoticeBanner id={noticeId} notice={notice} />
          )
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
            if (form.state.isSubmitting) return;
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
            isPending={isSending}
            isDisabled={isWaiting}
          >
            <FormattedMessage {...messages.send} />
          </Button>
        </form>
      </AuthCard>
    </>
  );
}
