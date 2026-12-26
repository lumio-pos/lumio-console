import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useRef } from "react";
import {
  defineMessages,
  FormattedMessage,
  type IntlShape,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { fieldProps } from "../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../components/form/focus-field.ts";
import { pickedDay } from "../../components/form/picked-day.ts";
import { Button } from "../../components/ui/button/button.tsx";
import {
  DateField,
  type Day,
} from "../../components/ui/date-field/date-field.tsx";
import { Dialog, DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import styles from "./pick-dates-dialog.module.css";

const messages = defineMessages({
  title: { id: "log.pickDates.title", defaultMessage: "Pilih tanggal" },
  first: { id: "log.pickDates.first", defaultMessage: "Dari tanggal" },
  firstEmpty: {
    id: "log.pickDates.first.empty",
    defaultMessage: "Pilih tanggal awalnya.",
  },
  last: { id: "log.pickDates.last", defaultMessage: "Sampai tanggal" },
  lastEmpty: {
    id: "log.pickDates.last.empty",
    defaultMessage: "Pilih tanggal akhirnya.",
  },
  lastTooEarly: {
    id: "log.pickDates.last.tooEarly",
    defaultMessage: "Tanggal ini sebelum tanggal awalnya.",
  },
  cancel: { id: "log.pickDates.cancel", defaultMessage: "Batal" },
  submit: { id: "log.pickDates.submit", defaultMessage: "Terapkan" },
});

const daySchema = (emptyMessage: string) =>
  v.pipe(pickedDay(emptyMessage), v.transform(String));

function datesSchema(intl: IntlShape) {
  return v.pipe(
    v.object({
      first: daySchema(intl.formatMessage(messages.firstEmpty)),
      last: daySchema(intl.formatMessage(messages.lastEmpty)),
    }),
    v.forward(
      v.check(
        ({ first, last }) => first <= last,
        intl.formatMessage(messages.lastTooEarly),
      ),
      ["last"],
    ),
  );
}

type PickDatesDialogProps = {
  /** Two dates as the API writes them. Both days belong to the choice. */
  onPick: (first: string, last: string) => void;
  onClose: () => void;
};

export function PickDatesDialog({ onPick, onClose }: PickDatesDialogProps) {
  const intl = useIntl();
  const formRef = useRef<HTMLFormElement>(null);
  const schema = datesSchema(intl);
  const defaultValues: { first: Day | null; last: Day | null } = {
    first: null,
    last: null,
  };
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: ({ value }) => {
      const { first, last } = v.parse(schema, value);
      onPick(first, last);
    },
  });

  return (
    <Dialog title={intl.formatMessage(messages.title)} onClose={onClose}>
      <form
        ref={formRef}
        // A script can submit past onSubmit. Outside a <dialog> element this
        // method sends what was picked nowhere.
        method="dialog"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className={styles.fields}>
          <form.Field name="first">
            {(field) => (
              <DateField
                label={intl.formatMessage(messages.first)}
                autoFocus
                {...fieldProps(field)}
              />
            )}
          </form.Field>
          <form.Field name="last">
            {(field) => (
              <DateField
                label={intl.formatMessage(messages.last)}
                {...fieldProps(field)}
              />
            )}
          </form.Field>
        </div>
        <DialogFooter>
          <Button variant="secondary" onPress={onClose}>
            <FormattedMessage {...messages.cancel} />
          </Button>
          <Button type="submit">
            <FormattedMessage {...messages.submit} />
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
