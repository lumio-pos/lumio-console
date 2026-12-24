import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useRef } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  type IntlShape,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { fieldProps } from "../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../components/form/focus-field.ts";
import { Button } from "../../components/ui/button/button.tsx";
import {
  DateField,
  type Day,
} from "../../components/ui/date-field/date-field.tsx";
import { Detail } from "../../components/ui/detail-list/detail-list.tsx";
import { DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import { TextField } from "../../components/ui/text-field/text-field.tsx";
import type { PlatformInvoice } from "../../lib/api/generated/model/index.valibot.ts";
import { ApiError } from "../../lib/api/request.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import { InvoicePeriod } from "./invoice-cells.tsx";
import { InvoiceSummary } from "./invoice-summary.tsx";
import styles from "./payment-form.module.css";
import { isUnclear, type Transfer } from "./use-payment.ts";

const messages = defineMessages({
  number: { id: "invoices.payment.number", defaultMessage: "Nomor" },
  period: { id: "invoices.payment.period", defaultMessage: "Periode" },
  paidOn: {
    id: "invoices.payment.paidOn",
    defaultMessage: "Tanggal transfer diterima",
  },
  paidOnHelper: {
    id: "invoices.payment.paidOn.helper",
    defaultMessage: "Ikuti tanggal di rekening koran.",
  },
  paidOnEmpty: {
    id: "invoices.payment.paidOn.empty",
    defaultMessage: "Pilih tanggal transfernya.",
  },
  paidOnLater: {
    id: "invoices.payment.paidOn.later",
    defaultMessage: "Tanggal tidak boleh setelah hari ini.",
  },
  paidOnOver: {
    id: "invoices.payment.paidOn.over",
    defaultMessage:
      "Periode dari tanggal ini sudah lewat. Cek lagi tanggalnya.",
  },
  reference: {
    id: "invoices.payment.reference",
    defaultMessage: "Referensi bank",
  },
  referenceExample: {
    id: "invoices.payment.reference.example",
    defaultMessage: "Contoh: BCA 2412 0093",
  },
  referenceHelper: {
    id: "invoices.payment.reference.helper",
    defaultMessage: "Tercatat di riwayat aktivitas sebagai bukti pembayaran.",
  },
  referenceEmpty: {
    id: "invoices.payment.reference.empty",
    defaultMessage: "Tulis referensi dari rekening koran.",
  },
  referenceLong: {
    id: "invoices.payment.reference.long",
    defaultMessage: "Tulis referensi paling panjang 64 karakter.",
  },
  notRecorded: {
    id: "invoices.payment.notRecorded",
    defaultMessage: "Pembayaran mungkin belum tercatat",
  },
  notRecordedNext: {
    id: "invoices.payment.notRecorded.next",
    defaultMessage:
      "Jawaban server tidak sampai. Waktu dicek lagi, tagihan ini masih belum dibayar, tapi yang tadi bisa saja masih diproses. Tandai lagi kalau transfernya memang sudah masuk.",
  },
  totalChanged: {
    id: "invoices.payment.totalChanged",
    defaultMessage: "Total tagihan baru saja berubah",
  },
  sellsAgain: {
    id: "invoices.payment.sellsAgain",
    defaultMessage: "Kasirnya bisa jualan lagi begitu tagihan ini lunas.",
  },
  cancel: { id: "invoices.payment.cancel", defaultMessage: "Batal" },
  submit: { id: "invoices.payment.submit", defaultMessage: "Tandai lunas" },
});
const intervalMessages = defineMessages({
  monthly: { id: "invoices.payment.monthly", defaultMessage: "bulanan" },
  yearly: { id: "invoices.payment.yearly", defaultMessage: "tahunan" },
});
const newPeriodMessages = defineMessages({
  monthly: {
    id: "invoices.payment.newPeriod.monthly",
    defaultMessage: "1 bulan mulai tanggal transfer",
  },
  yearly: {
    id: "invoices.payment.newPeriod.yearly",
    defaultMessage: "1 tahun mulai tanggal transfer",
  },
});
const totalBeforeMessage = defineMessage<{ total: string }>({
  id: "invoices.payment.totalBefore",
  defaultMessage: "Tadinya {total}. Cocokkan lagi transfernya.",
});
const stoppedMessage = defineMessage<{ date: Date }>({
  id: "invoices.payment.stopped",
  defaultMessage: "Toko tidak aktif sejak {date, date, medium}",
});
const beforeIssueMessage = defineMessage<{ date: Date }>({
  id: "invoices.payment.paidOn.beforeIssue",
  defaultMessage: "Tanggal ini sebelum tagihan terbit, {date, date, medium}.",
});

/** The bounds of the API. */
function transferSchema(intl: IntlShape) {
  return v.object({
    paidOn: v.pipe(
      v.custom<Day | null>(
        (day) => day !== null,
        intl.formatMessage(messages.paidOnEmpty),
      ),
      v.transform(String),
    ),
    reference: v.pipe(
      v.string(),
      // A text out of a table or a web page can bring a tab, a line break or a
      // blank without a width with it, which the API refuses.
      v.transform((text) =>
        text.replaceAll(/[\p{Cc}\p{Zl}\p{Zp}\u200b]/gu, " ").trim(),
      ),
      v.nonEmpty(intl.formatMessage(messages.referenceEmpty)),
      v.maxCodePoints(64, intl.formatMessage(messages.referenceLong)),
    ),
  });
}

/** What the API has against the date, or undefined for any other failure. */
function refusedDate(
  intl: IntlShape,
  failure: Error | null,
  { issuedAt }: PlatformInvoice,
): string | undefined {
  if (!(failure instanceof ApiError)) return undefined;
  if (failure.hasCode("E-700015")) {
    return intl.formatMessage(messages.paidOnLater);
  }
  if (failure.hasCode("E-700016")) {
    return intl.formatMessage(beforeIssueMessage, { date: new Date(issuedAt) });
  }
  if (failure.hasCode("E-700017")) {
    return intl.formatMessage(messages.paidOnOver);
  }
  return undefined;
}

/** Midnight in WIB, as the API takes the date of a transfer. */
function isBefore(paidOn: Day | null, instant: string): boolean {
  return (
    paidOn !== null &&
    Date.parse(`${paidOn.toString()}T00:00:00+07:00`) < Date.parse(instant)
  );
}

/** What the person typed, before it is checked. */
export type PaymentValues = { paidOn: Day | null; reference: string };

type PaymentFormProps = {
  invoice: PlatformInvoice;
  /** What the person saw before the invoice was read. */
  seenTotal: number;
  failure: Error | null;
  /** What the form starts with, and then what was last sent. */
  typed: PaymentValues;
  isPaying: boolean;
  /** Gives back why it failed. */
  onPay: (transfer: Transfer, typed: PaymentValues) => Promise<Error | null>;
  onCancel: () => void;
};

/** The check against the bank statement and the confirmation in one. */
export function PaymentForm({
  invoice,
  seenTotal,
  failure,
  typed,
  isPaying,
  onPay,
  onCancel,
}: PaymentFormProps) {
  const intl = useIntl();
  const formRef = useRef<HTMLFormElement>(null);
  const schema = transferSchema(intl);
  const form = useForm({
    defaultValues: typed,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value }) => {
      const refusal = await onPay(v.parse(schema, value), value);
      if (refusedDate(intl, refusal, invoice) === undefined) return;
      formRef.current
        ?.querySelector<HTMLButtonElement>('button[name="paidOn"]')
        ?.focus();
    },
  });
  const { tenant, billingInterval, periodStart } = invoice;
  const hasStopped = tenant.subscriptionStatus.state === "read_only";
  const dateRefusal = refusedDate(intl, failure, invoice);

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
      {isUnclear(failure) ? (
        <StatusBanner
          tone="warning"
          title={intl.formatMessage(messages.notRecorded)}
        >
          <FormattedMessage {...messages.notRecordedNext} />
        </StatusBanner>
      ) : (
        invoice.total === seenTotal &&
        dateRefusal === undefined && <FailureBanner error={failure} />
      )}
      {invoice.total !== seenTotal && (
        <StatusBanner
          tone="warning"
          title={intl.formatMessage(messages.totalChanged)}
        >
          <FormattedMessage
            {...totalBeforeMessage}
            values={{ total: formatRupiah(seenTotal) }}
          />
        </StatusBanner>
      )}
      {hasStopped && (
        <StatusBanner
          tone="neutral"
          title={intl.formatMessage(stoppedMessage, {
            date: new Date(tenant.subscriptionStatus.changedAt),
          })}
        >
          <FormattedMessage {...messages.sellsAgain} />
        </StatusBanner>
      )}
      <InvoiceSummary invoice={invoice}>
        <Detail name={intl.formatMessage(messages.number)}>
          {invoice.number}
        </Detail>
        <Detail name={intl.formatMessage(messages.period)}>
          <form.Subscribe selector={({ values }) => values.paidOn}>
            {(paidOn) =>
              // A transfer from before the lapse does not move the period.
              hasStopped && !isBefore(paidOn, periodStart) ? (
                <FormattedMessage {...newPeriodMessages[billingInterval]} />
              ) : (
                <>
                  <InvoicePeriod invoice={invoice} />
                  {", "}
                  <FormattedMessage {...intervalMessages[billingInterval]} />
                </>
              )
            }
          </form.Subscribe>
        </Detail>
      </InvoiceSummary>
      <div className={styles.fields}>
        <form.Field name="paidOn">
          {(field) => {
            const { error, ...props } = fieldProps(field);
            // Not an error of the form, whose next check would remove it while
            // the refused date is still there.
            const isRefused =
              props.value?.toString() === typed.paidOn?.toString();
            return (
              <DateField
                label={intl.formatMessage(messages.paidOn)}
                description={intl.formatMessage(messages.paidOnHelper)}
                autoFocus
                {...props}
                error={error ?? (isRefused ? dateRefusal : undefined)}
                isDisabled={isPaying}
              />
            );
          }}
        </form.Field>
        <form.Field name="reference">
          {(field) => (
            <TextField
              label={intl.formatMessage(messages.reference)}
              placeholder={intl.formatMessage(messages.referenceExample)}
              description={intl.formatMessage(messages.referenceHelper)}
              autoComplete="off"
              {...fieldProps(field)}
              isReadOnly={isPaying}
            />
          )}
        </form.Field>
      </div>
      <DialogFooter>
        <Button variant="secondary" isDisabled={isPaying} onPress={onCancel}>
          <FormattedMessage {...messages.cancel} />
        </Button>
        <Button type="submit" isPending={isPaying}>
          <FormattedMessage {...messages.submit} />
        </Button>
      </DialogFooter>
    </form>
  );
}
