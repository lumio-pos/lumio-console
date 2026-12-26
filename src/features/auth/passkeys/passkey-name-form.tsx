import { revalidateLogic, useForm } from "@tanstack/react-form";
import { type ReactNode, type Ref, useRef, useState } from "react";
import { defineMessages, useIntl } from "react-intl";
import * as v from "valibot";
import { displayName } from "../../../components/form/display-name.ts";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import formStyles from "../components/auth-form.module.css";
import { deviceName } from "./device-name.ts";

const messages = defineMessages({
  label: { id: "auth.passkey.name", defaultMessage: "Nama passkey" },
  helper: {
    id: "auth.passkey.name.helper",
    defaultMessage: "Supaya kamu tahu passkey ini ada di perangkat mana.",
  },
  empty: {
    id: "auth.passkey.name.empty",
    defaultMessage: "Tulis nama untuk passkey ini.",
  },
  tooLong: {
    id: "auth.passkey.name.long",
    defaultMessage: "Tulis nama paling panjang 60 karakter.",
  },
});

type PasskeyNameFormProps = {
  isSending: boolean;
  /** Of what the focus skips on its way into the field. */
  describedBy?: string;
  ref?: Ref<HTMLInputElement>;
  onSubmit: (name: string) => void;
  /** The buttons. */
  children: ReactNode;
};

/** Asks by which name the person knows the device of a new passkey. */
export function PasskeyNameForm({
  isSending,
  describedBy,
  ref,
  onSubmit,
  children,
}: PasskeyNameFormProps) {
  const intl = useIntl();
  const formRef = useRef<HTMLFormElement>(null);
  const [firstName] = useState(() => deviceName(intl));
  const schema = v.object({
    name: displayName({
      maxLength: 60,
      empty: intl.formatMessage(messages.empty),
      tooLong: intl.formatMessage(messages.tooLong),
    }),
  });
  const form = useForm({
    defaultValues: { name: firstName },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: ({ value }) => onSubmit(v.parse(schema, value).name),
  });

  return (
    <form
      ref={formRef}
      // A script can submit past onSubmit. Outside a <dialog> element this
      // method sends what was typed nowhere.
      method="dialog"
      className={formStyles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!isSending) void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => (
          <TextField
            ref={ref}
            label={intl.formatMessage(messages.label)}
            description={intl.formatMessage(messages.helper)}
            autoComplete="off"
            autoFocus
            aria-describedby={describedBy}
            isReadOnly={isSending}
            {...fieldProps(field)}
          />
        )}
      </form.Field>
      {children}
    </form>
  );
}
