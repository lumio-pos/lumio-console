import { revalidateLogic, useForm } from "@tanstack/react-form";
import { type ReactNode, useRef } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  type IntlShape,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { fieldProps } from "../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../components/form/focus-field.ts";
import { Button } from "../../components/ui/button/button.tsx";
import { DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import { SelectField } from "../../components/ui/select-field/select-field.tsx";
import { TextField } from "../../components/ui/text-field/text-field.tsx";
import type {
  PlatformRole,
  PlatformStaff,
} from "../../lib/api/generated/model/index.valibot.ts";
import { ApiError } from "../../lib/api/request.ts";
import { displayName } from "../../components/form/display-name.ts";
import { StaffFailure } from "./staff-failure.tsx";
import styles from "./staff-form.module.css";

const messages = defineMessages({
  name: { id: "staff.form.name", defaultMessage: "Nama" },
  nameExample: {
    id: "staff.form.name.example",
    defaultMessage: "Nama lengkap",
  },
  nameEmpty: {
    id: "staff.form.name.empty",
    defaultMessage: "Tulis nama lengkapnya.",
  },
  nameLong: {
    id: "staff.form.name.long",
    defaultMessage: "Tulis nama paling panjang 100 karakter.",
  },
  email: { id: "staff.form.email", defaultMessage: "Email" },
  emailExample: {
    id: "staff.form.email.example",
    defaultMessage: "nama@lumiopos.com",
  },
  emailHelper: {
    id: "staff.form.email.helper",
    defaultMessage: "Link aktivasi dikirim ke email ini.",
  },
  emailFixed: {
    id: "staff.form.email.fixed",
    defaultMessage: "Tidak bisa diganti. Untuk email lain, undang staf baru.",
  },
  emailEmpty: {
    id: "staff.form.email.empty",
    defaultMessage: "Tulis emailnya.",
  },
  emailMalformed: {
    id: "staff.form.email.malformed",
    defaultMessage: "Tulis email lengkap, misalnya nama@lumiopos.com.",
  },
  emailTaken: {
    id: "staff.form.email.taken",
    defaultMessage: "Email ini sudah dipakai staf lain.",
  },
  role: { id: "staff.form.role", defaultMessage: "Peran" },
  rolePlaceholder: {
    id: "staff.form.role.placeholder",
    defaultMessage: "Pilih peran",
  },
  roleEmpty: { id: "staff.form.role.empty", defaultMessage: "Pilih perannya." },
  roleGone: {
    id: "staff.form.role.gone",
    defaultMessage: "Peran ini sudah tidak ada. Pilih yang lain.",
  },
  cancel: { id: "staff.form.cancel", defaultMessage: "Batal" },
});
const emailTakenByMessage = defineMessage<{ name: string }>({
  id: "staff.form.email.takenBy",
  defaultMessage: "Email ini sudah dipakai {name}.",
});

export type StaffValues = { name: string; email: string; roleId: string };

/** The API checks the rest of the email. */
function staffSchema(intl: IntlShape) {
  return v.object({
    name: displayName({
      maxLength: 100,
      empty: intl.formatMessage(messages.nameEmpty),
      tooLong: intl.formatMessage(messages.nameLong),
    }),
    email: v.pipe(
      v.string(),
      // An address out of a chat or a document can bring marks that nobody
      // sees, which the API refuses. A tab stays: without it two cells of a
      // spreadsheet would become one address of somebody else.
      v.transform((text) => text.replaceAll(/\p{Cf}/gu, "").trim()),
      v.nonEmpty(intl.formatMessage(messages.emailEmpty)),
    ),
    roleId: v.pipe(
      v.string(),
      v.nonEmpty(intl.formatMessage(messages.roleEmpty)),
    ),
  });
}

/** The field that the API refused, or undefined after any other failure. */
function refusedField(failure: Error | null): "email" | "roleId" | undefined {
  if (!(failure instanceof ApiError)) return undefined;
  if (failure.hasCode("E-110001") || failure.hasCode("E-700006")) {
    return "email";
  }
  // The role was deleted after the list of them was read.
  return failure.errors.some(({ field }) => field === "roleId")
    ? "roleId"
    : undefined;
}

type StaffFormProps = {
  /** Left out for an invitation. */
  person?: PlatformStaff;
  roles: PlatformRole[];
  /** For the name behind an email that is taken. */
  people?: PlatformStaff[];
  /** What the chosen role means for the person. */
  describeRole?: (roleId: string) => string | undefined;
  failure: Error | null;
  isPending: boolean;
  /** Gives back why it failed. */
  onSubmit: (values: StaffValues) => Promise<Error | null>;
  onCancel: () => void;
  /** Of the button that sends it. */
  children: ReactNode;
};

export function StaffForm({
  person,
  roles,
  people = [],
  describeRole,
  failure,
  isPending,
  onSubmit,
  onCancel,
  children,
}: StaffFormProps) {
  const intl = useIntl();
  const formRef = useRef<HTMLFormElement>(null);
  const schema = staffSchema(intl);

  function describeRefusal(refusal: Error, { email }: StaffValues): string {
    if (refusedField(refusal) === "roleId") {
      return intl.formatMessage(messages.roleGone);
    }
    if (refusal instanceof ApiError && refusal.hasCode("E-110001")) {
      return intl.formatMessage(messages.emailMalformed);
    }
    const owner = people.find((other) => other.email === email.toLowerCase());
    return owner
      ? intl.formatMessage(emailTakenByMessage, { name: owner.name })
      : intl.formatMessage(messages.emailTaken);
  }

  const defaultValues: StaffValues = {
    name: person?.name ?? "",
    email: person?.email ?? "",
    roleId: person?.role.id ?? "",
  };
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value, formApi }) => {
      const values = v.parse(schema, value);
      const refusal = await onSubmit(values);
      const field = refusedField(refusal);
      if (refusal === null || field === undefined) return;
      const errors = [{ message: describeRefusal(refusal, values) }];
      // onDynamic, because the next check of the schema replaces it.
      formApi.setErrorMap({ onDynamic: { fields: { [field]: errors } } });
      focusFirstInvalidField(formRef.current, formApi);
    },
  });

  return (
    <form
      ref={formRef}
      // A script can submit past onSubmit. Outside a <dialog> element this
      // method sends what was typed nowhere.
      method="dialog"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {refusedField(failure) === undefined && (
        <StaffFailure error={failure} action="changeRole" />
      )}
      <div className={styles.fields}>
        <form.Field name="name">
          {(field) => (
            <TextField
              label={intl.formatMessage(messages.name)}
              placeholder={intl.formatMessage(messages.nameExample)}
              autoComplete="off"
              autoFocus
              {...fieldProps(field)}
              isReadOnly={isPending}
            />
          )}
        </form.Field>
        <form.Field name="email">
          {(field) => (
            <TextField
              type="email"
              label={intl.formatMessage(messages.email)}
              placeholder={intl.formatMessage(messages.emailExample)}
              description={intl.formatMessage(
                person ? messages.emailFixed : messages.emailHelper,
              )}
              autoComplete="off"
              {...fieldProps(field)}
              isReadOnly={isPending || person !== undefined}
            />
          )}
        </form.Field>
        <form.Field name="roleId">
          {(field) => (
            <SelectField
              label={intl.formatMessage(messages.role)}
              placeholder={intl.formatMessage(messages.rolePlaceholder)}
              options={roles.map(({ id, name }) => ({ value: id, name }))}
              description={describeRole?.(field.state.value)}
              {...fieldProps(field)}
              isReadOnly={isPending}
            />
          )}
        </form.Field>
      </div>
      <DialogFooter>
        <Button variant="secondary" isDisabled={isPending} onPress={onCancel}>
          <FormattedMessage {...messages.cancel} />
        </Button>
        <Button type="submit" isPending={isPending}>
          {children}
        </Button>
      </DialogFooter>
    </form>
  );
}
