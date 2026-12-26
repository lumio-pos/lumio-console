import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useId, useRef } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { Button } from "../../../components/ui/button/button.tsx";
import { PasswordField } from "../../../components/ui/password-field/password-field.tsx";
import formStyles from "../components/auth-form.module.css";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { AuthLayout } from "../components/auth-layout.tsx";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { newPasswordField } from "../validation.ts";
import styles from "./setup.module.css";

const messages = defineMessages({
  documentTitle: {
    id: "auth.setup.password.documentTitle",
    defaultMessage: "Aktifkan akun · Lumio Console",
  },
  title: {
    id: "auth.setup.password.title",
    defaultMessage: "Aktifkan akunmu",
  },
  label: {
    id: "auth.setup.password.label",
    defaultMessage: "Buat kata sandi",
  },
  name: { id: "auth.setup.password.name", defaultMessage: "kata sandi" },
  placeholder: {
    id: "auth.setup.password.placeholder",
    defaultMessage: "Minimal 8 karakter",
  },
  refused: {
    id: "auth.setup.password.refused",
    defaultMessage: "Kata sandi harus 8 sampai 128 karakter.",
  },
  next: { id: "auth.setup.password.next", defaultMessage: "Lanjut" },
});
const introMessage = defineMessage<{ email: string }>({
  id: "auth.setup.password.intro",
  defaultMessage: "Langkah 1 dari 2. Kamu akan masuk dengan {email}.",
});

type PasswordStepProps = {
  email: string;
  /** Empty when the person has not chosen one yet. */
  password: string;
  /** The API did not take this password. */
  isRefused: boolean;
  onNext: (password: string) => void;
};

/** The first page of the set-up. It calls nothing. */
export function PasswordStep({
  email,
  password,
  isRefused,
  onNext,
}: PasswordStepProps) {
  const intl = useIntl();
  const introId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const form = useForm({
    defaultValues: { password },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: v.object({ password: newPasswordField(intl) }) },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: ({ value }) => onNext(value.password),
  });

  return (
    <AuthLayout>
      <title>{intl.formatMessage(messages.documentTitle)}</title>
      <AuthHeading title={intl.formatMessage(messages.title)} introId={introId}>
        <FormattedMessage {...introMessage} values={{ email }} />
      </AuthHeading>
      <AuthCard>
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
          {/* A password manager stores the new password under this name. */}
          <input
            type="email"
            autoComplete="username"
            value={email}
            readOnly
            hidden
          />
          <div className={styles.titledField}>
            <form.Field name="password">
              {(field) => {
                const { error, ...props } = fieldProps(field);
                return (
                  <PasswordField
                    label={intl.formatMessage(messages.label)}
                    passwordName={intl.formatMessage(messages.name)}
                    placeholder={intl.formatMessage(messages.placeholder)}
                    autoComplete="new-password"
                    autoFocus
                    // The focus skips the heading, so a screen reader reads its
                    // text here.
                    aria-describedby={introId}
                    error={
                      isRefused && field.state.meta.isPristine
                        ? intl.formatMessage(messages.refused)
                        : error
                    }
                    {...props}
                  />
                );
              }}
            </form.Field>
          </div>
          <Button type="submit" isFullWidth>
            <FormattedMessage {...messages.next} />
          </Button>
        </form>
      </AuthCard>
    </AuthLayout>
  );
}
