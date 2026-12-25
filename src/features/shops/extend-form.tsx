import { ArrowRightIcon } from "@phosphor-icons/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useRef } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedDate,
  FormattedMessage,
  type IntlShape,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { DaysLeft } from "../../components/days-left.tsx";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { fieldProps } from "../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../components/form/focus-field.ts";
import { Button } from "../../components/ui/button/button.tsx";
import {
  DateField,
  type Day,
} from "../../components/ui/date-field/date-field.tsx";
import { DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import { TextField } from "../../components/ui/text-field/text-field.tsx";
import type {
  PlatformInvoice,
  PlatformTenantExtend,
} from "../../lib/api/generated/model/index.valibot.ts";
import { isError } from "../../lib/api/request.ts";
import { formatPeriod } from "../../lib/period.ts";
import {
  addDays,
  addMonths,
  dateInWib,
  daysBetween,
  lastMoment,
} from "../../lib/wib.ts";
import styles from "./extend-form.module.css";
import { LIMIT_DAYS, type RunningPeriod } from "./extension.ts";
import { reasonSchema } from "./reason.ts";

const messages = defineMessages({
  now: { id: "shops.extend.now", defaultMessage: "Sekarang" },
  then: { id: "shops.extend.then", defaultMessage: "Jadi" },
  endsOn: { id: "shops.extend.endsOn", defaultMessage: "Berakhir tanggal" },
  endsOnEmpty: {
    id: "shops.extend.endsOn.empty",
    defaultMessage: "Pilih tanggal berakhirnya.",
  },
  noLimit: {
    id: "shops.extend.noLimit",
    defaultMessage: "Owner tidak punya batas tanggal.",
  },
  reason: { id: "shops.extend.reason", defaultMessage: "Alasan" },
  reasonExample: {
    id: "shops.extend.reason.example",
    defaultMessage: "Contoh: transfer tertahan di bank",
  },
  reasonHelper: {
    id: "shops.extend.reason.helper",
    defaultMessage: "Tercatat di riwayat aktivitas.",
  },
  noInvoice: {
    id: "shops.extend.noInvoice",
    defaultMessage: "Belum ada tagihan",
  },
  noInvoiceNext: {
    id: "shops.extend.noInvoice.next",
    defaultMessage: "Tagihan pertama ikut mundur bersama akhir masa coba.",
  },
  followsDate: {
    id: "shops.extend.follows.date",
    defaultMessage: "Jatuh tempo dan periodenya ikut tanggal baru.",
  },
  cancel: { id: "shops.extend.form.cancel", defaultMessage: "Batal" },
  submit: { id: "shops.extend.submit", defaultMessage: "Perpanjang" },
});
const addedMessage = defineMessage<{ days: number }>({
  id: "shops.extend.added",
  defaultMessage: ", ditambah {days, number} hari",
});
const limitMessage = defineMessage<{ date: Date; days: number }>({
  id: "shops.extend.limit",
  defaultMessage:
    "Paling lama {date, date, medium}, ditambah {days, number} hari.",
});
const dateMessages = defineMessages<{
  tooLate: { date: Date };
  tooEarly: { date: Date };
}>({
  tooLate: {
    id: "shops.extend.endsOn.tooLate",
    defaultMessage:
      "Paling lama {date, date, medium}. Lebih dari itu lewat Owner.",
  },
  tooEarly: {
    id: "shops.extend.endsOn.tooEarly",
    defaultMessage: "Pilih tanggal setelah {date, date, medium}.",
  },
});
const invoiceTitles = defineMessages<{
  trial: { number: string };
  grace: { number: string };
}>({
  trial: {
    id: "shops.extend.follows",
    defaultMessage: "{number} ikut mundur",
  },
  grace: {
    id: "shops.extend.unchanged",
    defaultMessage: "{number} tidak berubah",
  },
});
const paidFromMessage = defineMessage<{ date: Date }>({
  id: "shops.extend.unchanged.paidFrom",
  defaultMessage: "Masa aktif tetap dihitung mulai {date, date, medium}.",
});
const newDatesMessage = defineMessage<{ dueOn: string; period: string }>({
  id: "shops.extend.follows.dates",
  defaultMessage: "Jatuh tempo {dueOn}, periode {period}.",
});

function extensionSchema(
  intl: IntlShape,
  { state, endsAt }: RunningPeriod,
  hasLimit: boolean,
) {
  const lastDay = lastMoment(endsAt);
  return v.object({
    endsOn: v.pipe(
      v.custom<Day | null>(
        (day) => day !== null,
        intl.formatMessage(messages.endsOnEmpty),
      ),
      v.transform((day) => daysAdded(endsAt, day)),
      v.minValue(
        1,
        intl.formatMessage(dateMessages.tooEarly, { date: lastDay }),
      ),
      v.maxValue(
        hasLimit ? LIMIT_DAYS[state] : Infinity,
        intl.formatMessage(dateMessages.tooLate, {
          date: addDays(lastDay, LIMIT_DAYS[state]),
        }),
      ),
    ),
    reason: reasonSchema(intl),
  });
}

function daysAdded(endsAt: string, day: Day | null): number {
  return daysBetween(dateInWib(lastMoment(endsAt)), String(day));
}

type ExtendFormProps = {
  period: RunningPeriod;
  /** The open one, if there is any. */
  invoice?: PlatformInvoice;
  hasLimit: boolean;
  /** What the form starts with. */
  reason: string;
  failure: Error | null;
  isPending: boolean;
  onExtend: (extension: PlatformTenantExtend) => Promise<void>;
  onCancel: () => void;
};

export function ExtendForm({
  period,
  invoice,
  hasLimit,
  reason,
  failure,
  isPending,
  onExtend,
  onCancel,
}: ExtendFormProps) {
  const intl = useIntl();
  const formRef = useRef<HTMLFormElement>(null);
  const { state, endsAt } = period;
  const schema = extensionSchema(intl, period, hasLimit);
  const defaultValues: { endsOn: Day | null; reason: string } = {
    endsOn: null,
    reason,
  };
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: ({ value }) => {
      const { endsOn: added, reason: text } = v.parse(schema, value);
      return onExtend({ days: added, stateEndsAt: endsAt, reason: text });
    },
  });
  const endsOn = useStore(form.store, ({ values }) => values.endsOn);
  const days = endsOn && daysAdded(endsAt, endsOn);
  const limit = {
    date: addDays(lastMoment(endsAt), LIMIT_DAYS[state]),
    days: LIMIT_DAYS[state],
  };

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
      {isError(failure, "E-700021") ? (
        // The person was an Owner when the page opened.
        <StatusBanner tone="error">
          <FormattedMessage {...dateMessages.tooLate} values={limit} />
        </StatusBanner>
      ) : (
        <FailureBanner error={failure} />
      )}
      <DateChange endsAt={endsAt} days={days} />
      <div className={styles.fields}>
        <form.Field name="endsOn">
          {(field) => (
            <DateField
              label={intl.formatMessage(messages.endsOn)}
              description={
                hasLimit
                  ? intl.formatMessage(limitMessage, limit)
                  : intl.formatMessage(messages.noLimit)
              }
              autoFocus
              {...fieldProps(field)}
              isDisabled={isPending}
            />
          )}
        </form.Field>
        <form.Field name="reason">
          {(field) => (
            <TextField
              label={intl.formatMessage(messages.reason)}
              placeholder={intl.formatMessage(messages.reasonExample)}
              description={intl.formatMessage(messages.reasonHelper)}
              autoComplete="off"
              {...fieldProps(field)}
              isReadOnly={isPending}
            />
          )}
        </form.Field>
      </div>
      <InvoiceEffect period={period} invoice={invoice} days={days} />
      <DialogFooter>
        <Button variant="secondary" isDisabled={isPending} onPress={onCancel}>
          <FormattedMessage {...messages.cancel} />
        </Button>
        <Button type="submit" isPending={isPending}>
          <FormattedMessage {...messages.submit} />
        </Button>
      </DialogFooter>
    </form>
  );
}

type DateChangeProps = {
  endsAt: string;
  /** Null until a date is picked. */
  days: number | null;
};

/** The last day as it is, and as it will be. */
function DateChange({ endsAt, days }: DateChangeProps) {
  const before = lastMoment(endsAt);
  const after = days === null ? null : addDays(before, days);
  return (
    <div className={styles.change}>
      <div className={styles.date}>
        <p className={`lumio-text-caption ${styles.detail}`}>
          <FormattedMessage {...messages.now} />
        </p>
        <p className="lumio-text-title-m">
          <FormattedDate value={before} dateStyle="medium" />
        </p>
        <p className={`lumio-text-caption ${styles.detail}`}>
          <DaysLeft date={before} />
        </p>
      </div>
      <ArrowRightIcon aria-hidden className={styles.arrow} />
      <div className={styles.date}>
        <p className={`lumio-text-caption ${styles.detail}`}>
          <FormattedMessage {...messages.then} />
        </p>
        <p className="lumio-text-title-m">
          {after ? <FormattedDate value={after} dateStyle="medium" /> : "—"}
        </p>
        {after && days !== null && (
          <p className={`lumio-text-caption ${styles.detail}`}>
            <DaysLeft date={after} />
            {days > 0 && (
              <FormattedMessage {...addedMessage} values={{ days }} />
            )}
          </p>
        )}
      </div>
    </div>
  );
}

type InvoiceEffectProps = Pick<ExtendFormProps, "period" | "invoice"> &
  Pick<DateChangeProps, "days">;

/** What the extension does to the invoice that is open. */
function InvoiceEffect({
  period: { state, endsAt },
  invoice,
  days,
}: InvoiceEffectProps) {
  const intl = useIntl();
  if (!invoice) {
    // Only a shop without an outlet has none in its grace.
    return state === "trial" ? (
      <StatusBanner
        tone="neutral"
        title={intl.formatMessage(messages.noInvoice)}
      >
        <FormattedMessage {...messages.noInvoiceNext} />
      </StatusBanner>
    ) : null;
  }

  function newDates({ billingInterval }: PlatformInvoice, added: number) {
    const start = addDays(new Date(endsAt), added);
    const end = addMonths(start, billingInterval === "yearly" ? 12 : 1);
    return {
      dueOn: intl.formatDate(lastMoment(start.toISOString()), {
        day: "numeric",
        month: "short",
      }),
      period: formatPeriod(intl, start.toISOString(), end.toISOString()),
    };
  }

  return (
    <StatusBanner
      tone="neutral"
      title={intl.formatMessage(invoiceTitles[state], {
        number: invoice.number,
      })}
    >
      {state === "grace" ? (
        <FormattedMessage
          {...paidFromMessage}
          values={{ date: new Date(invoice.periodStart) }}
        />
      ) : days !== null && days > 0 ? (
        <FormattedMessage
          {...newDatesMessage}
          values={newDates(invoice, days)}
        />
      ) : (
        <FormattedMessage {...messages.followsDate} />
      )}
    </StatusBanner>
  );
}
