import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useId, useRef } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { Button } from "../../../components/ui/button/button.tsx";
import { PasswordField } from "../../../components/ui/password-field/password-field.tsx";
import type { PlatformSessionCreate } from "../../../lib/api/generated/model/index.valibot.ts";
import formStyles from "../components/auth-form.module.css";
import { emailField, passwordField } from "../validation.ts";
import {
  EmailField,
  FirstPageHeading,
  type FirstPageNotice,
} from "./first-page.tsx";
import { QuestionRow } from "./question-row.tsx";
import { firstClickOnly } from "./second-click.ts";
import styles from "./sign-in-page.module.css";

const messages = defineMessages({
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
  question: {
    id: "auth.signIn.useEmailCode.question",
    defaultMessage: "Tanpa kata sandi?",
  },
  useEmailCode: {
    id: "auth.signIn.useEmailCode",
    defaultMessage: "Pakai kode email",
  },
  newLink: {
    id: "auth.signIn.newLink",
    defaultMessage: "Lupa kata sandi? Minta Owner kirim link baru.",
  },
});

type CredentialsStepProps = {
  /** Empty when nobody knows it yet. */
  email: string;
  notice: FirstPageNotice | undefined;
  onNext: (credentials: Omit<PlatformSessionCreate, "code">) => void;
  /** Gets the email as it is typed so far. */
  onUseEmailCode: (email: string) => void;
};

/** The first page of a sign-in with a password. It calls nothing. */
export function CredentialsStep({
  email,
  notice,
  onNext,
  onUseEmailCode,
}: CredentialsStepProps) {
  const intl = useIntl();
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
  // The focus skips the heading, so a screen reader reads the notice here.
  const describedBy = notice && noticeId;

  return (
    <>
      <FirstPageHeading notice={notice} noticeId={noticeId} />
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
              <EmailField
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
      <QuestionRow question={messages.question}>
        <Button
          variant="ghost"
          size="small"
          onClick={firstClickOnly(() =>
            onUseEmailCode(form.getFieldValue("email")),
          )}
        >
          <FormattedMessage {...messages.useEmailCode} />
        </Button>
      </QuestionRow>
      <p className={`lumio-text-caption ${styles.caption}`}>
        <FormattedMessage {...messages.newLink} />
      </p>
    </>
  );
}
