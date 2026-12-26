import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useId, useRef, useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { Button } from "../../../components/ui/button/button.tsx";
import { startPlatformEmailSignIn } from "../../../lib/api/generated/endpoints.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import formStyles from "../components/auth-form.module.css";
import { emailField } from "../validation.ts";
import {
  EmailField,
  FirstPageHeading,
  type FirstPageNotice,
} from "./first-page.tsx";
import { QuestionRow } from "./question-row.tsx";
import { firstClickOnly } from "./second-click.ts";

const messages = defineMessages({
  send: { id: "auth.signIn.sendCode", defaultMessage: "Kirim kode" },
  question: {
    id: "auth.signIn.usePassword.question",
    defaultMessage: "Punya kata sandi?",
  },
  usePassword: {
    id: "auth.signIn.usePassword",
    defaultMessage: "Pakai kata sandi",
  },
});

type EmailStepProps = {
  /** Empty when nobody knows it yet. */
  email: string;
  notice: FirstPageNotice | undefined;
  failure: Error | null;
  onFailure: (failure: Error | null) => void;
  /** The API has answered, which says nothing about the address. */
  onSent: (email: string) => void;
  /** Gets the email as it is typed so far. */
  onUsePassword: (email: string) => void;
};

/** The first page of the sign-in. */
export function EmailStep({
  email,
  notice,
  failure,
  onFailure,
  onSent,
  onUsePassword,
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
      <FirstPageHeading
        notice={notice}
        noticeId={noticeId}
        failure={failure && <FailureBanner error={failure} />}
      />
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
            <EmailField
              ref={emailRef}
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
      <QuestionRow question={messages.question}>
        <Button
          variant="ghost"
          size="small"
          isDisabled={isSending}
          onClick={firstClickOnly(() =>
            onUsePassword(form.getFieldValue("email")),
          )}
        >
          <FormattedMessage {...messages.usePassword} />
        </Button>
      </QuestionRow>
    </>
  );
}
