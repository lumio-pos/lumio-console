import { revalidateLogic, useForm } from "@tanstack/react-form";
import { type ReactNode, useId, useRef } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  type IntlShape,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { Button } from "../../../components/ui/button/button.tsx";
import { Checkbox } from "../../../components/ui/checkbox/checkbox.tsx";
import { DialogFooter } from "../../../components/ui/dialog/dialog.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import type {
  PlatformPermission,
  PlatformRole,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { ApiError } from "../../../lib/api/request.ts";
import { displayName } from "../../../components/form/display-name.ts";
import {
  capitalize,
  hasUnknownPermission,
  needsInvoices,
  type PermissionGroup,
  permissionGroups,
  permissionName,
  permissionsOf,
  withPermission,
} from "./permissions.ts";
import styles from "./role-form.module.css";

const messages = defineMessages({
  name: { id: "staff.role.form.name", defaultMessage: "Nama peran" },
  nameExample: {
    id: "staff.role.form.name.example",
    defaultMessage: "Contoh: Keuangan",
  },
  nameEmpty: {
    id: "staff.role.form.name.empty",
    defaultMessage: "Tulis nama perannya.",
  },
  nameLong: {
    id: "staff.role.form.name.long",
    defaultMessage: "Tulis nama paling panjang 60 karakter.",
  },
  needsInvoices: {
    id: "staff.role.form.needsInvoices",
    defaultMessage: "Centang Melihat tagihan dulu.",
  },
  unknown: {
    id: "staff.role.form.unknown",
    defaultMessage:
      "Peran ini juga punya izin yang belum dikenal console ini. Izin itu tidak berubah.",
  },
  cancel: { id: "staff.role.form.cancel", defaultMessage: "Batal" },
});
const groupMessages = defineMessages({
  billing: { id: "staff.role.form.billing", defaultMessage: "Tagihan" },
  support: { id: "staff.role.form.support", defaultMessage: "Dukungan" },
  oversight: {
    id: "staff.role.form.oversight",
    defaultMessage: "Pengawasan",
  },
});
const helpMessages = defineMessages({
  "invoices.view": {
    id: "staff.role.form.help.invoicesView",
    defaultMessage: "Tagihan semua toko beserta jumlahnya.",
  },
  "invoices.mark-paid": {
    id: "staff.role.form.help.invoicesMarkPaid",
    defaultMessage: "Mencatat transfer toko. Tidak bisa dibatalkan.",
  },
  "audit.view": {
    id: "staff.role.form.help.auditView",
    defaultMessage: "Semua yang dilakukan staf di console.",
  },
  "tenants.extend": {
    id: "staff.role.form.help.tenantsExtend",
    defaultMessage: "Sekali per toko, paling lama 30 atau 14 hari.",
  },
  "tills.view": {
    id: "staff.role.form.help.tillsView",
    defaultMessage: "Kontak terakhir dan kode error, tanpa isi penjualan.",
  },
  "support-access.request": {
    id: "staff.role.form.help.supportAccessRequest",
    defaultMessage: "Berlaku 24 jam setelah toko mengizinkan.",
  },
});
const nameTakenMessage = defineMessage<{ name: string }>({
  id: "staff.role.form.name.taken",
  defaultMessage: "Peran {name} sudah ada. Pakai nama lain.",
});

export type RoleValues = Pick<PlatformRole, "name" | "permissions">;

function roleSchema(intl: IntlShape) {
  return v.object({
    name: displayName({
      maxLength: 60,
      empty: intl.formatMessage(messages.nameEmpty),
      tooLong: intl.formatMessage(messages.nameLong),
    }),
    // The boxes offer only what exists, and none is a choice too. A strict list
    // would refuse a role with a permission that a newer API has added.
    permissions: v.custom<PlatformPermission[]>(Array.isArray),
  });
}

function isNameTaken(failure: Error | null): boolean {
  return failure instanceof ApiError && failure.hasCode("E-700008");
}

type RoleFormProps = {
  /** Left out for a new role. */
  role?: PlatformRole;
  /** Every role there is, to name the one that has the name already. */
  roles: PlatformRole[];
  failure: Error | null;
  isPending: boolean;
  /** Gives back why it failed. */
  onSubmit: (values: RoleValues) => Promise<Error | null>;
  onCancel: () => void;
  /** Of the button that sends it. */
  children: ReactNode;
};

export function RoleForm({
  role,
  roles,
  failure,
  isPending,
  onSubmit,
  onCancel,
  children,
}: RoleFormProps) {
  const intl = useIntl();
  const formRef = useRef<HTMLFormElement>(null);
  const schema = roleSchema(intl);
  const defaultValues: RoleValues = {
    name: role?.name ?? "",
    permissions: role?.permissions ?? [],
  };
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value, formApi }) => {
      const values = v.parse(schema, value);
      if (!isNameTaken(await onSubmit(values))) return;
      // The API compares without the letter case. A role that another Owner has
      // just made is not in the list yet.
      const taken = roles.find(
        ({ name }) => name.toLowerCase() === values.name.toLowerCase(),
      );
      const message = intl.formatMessage(nameTakenMessage, {
        name: taken?.name ?? values.name,
      });
      // onDynamic, because the next check of the schema replaces it.
      formApi.setErrorMap({ onDynamic: { fields: { name: [{ message }] } } });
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
      {!isNameTaken(failure) && <FailureBanner error={failure} />}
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
      <form.Field name="permissions">
        {({ state: { value: granted }, handleChange }) => (
          <>
            {permissionGroups.map((group) => (
              <PermissionBoxes
                key={group}
                group={group}
                granted={granted}
                isPending={isPending}
                onChange={handleChange}
              />
            ))}
            {hasUnknownPermission(granted) && (
              <p className={`lumio-text-caption ${styles.unknown}`}>
                <FormattedMessage {...messages.unknown} />
              </p>
            )}
          </>
        )}
      </form.Field>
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

type PermissionBoxesProps = {
  group: PermissionGroup;
  granted: PlatformPermission[];
  isPending: boolean;
  onChange: (granted: PlatformPermission[]) => void;
};

function PermissionBoxes({
  group,
  granted,
  isPending,
  onChange,
}: PermissionBoxesProps) {
  const intl = useIntl();
  const headingId = useId();
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className={styles.permissions}
    >
      <div id={headingId} className={`lumio-text-body-m ${styles.heading}`}>
        <FormattedMessage {...groupMessages[group]} />
      </div>
      {permissionsOf(group).map((permission) => {
        const isGranted = granted.includes(permission);
        const isOff =
          needsInvoices(permission) && !granted.includes("invoices.view");
        return (
          <Checkbox
            key={permission}
            label={capitalize(permissionName(intl, permission))}
            description={intl.formatMessage(
              isOff ? messages.needsInvoices : helpMessages[permission],
            )}
            value={isGranted}
            onChange={(isTicked) =>
              onChange(withPermission(granted, permission, isTicked))
            }
            // The API can hold one without the invoices. It has no effect
            // then, and can still be taken away.
            isReadOnly={(isOff && !isGranted) || isPending}
          />
        );
      })}
    </div>
  );
}
