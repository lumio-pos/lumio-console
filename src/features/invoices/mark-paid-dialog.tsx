import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedDate,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { Detail } from "../../components/ui/detail-list/detail-list.tsx";
import { Dialog, DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import type { PlatformInvoice } from "../../lib/api/generated/model/index.valibot.ts";
import { ApiError } from "../../lib/api/request.ts";
import { InvoiceSummary } from "./invoice-summary.tsx";
import { PaymentForm, type PaymentValues } from "./payment-form.tsx";
import { isUnclear, usePayment } from "./use-payment.ts";

const messages = defineMessages({
  intro: {
    id: "invoices.dialog.intro",
    defaultMessage:
      "Cocokkan dulu dengan rekening koran. Tagihan yang sudah lunas tidak bisa dibatalkan.",
  },
  paidBefore: {
    id: "invoices.dialog.paidBefore",
    defaultMessage:
      "Pembayaran ini sudah dicatat lebih dulu. Tidak ada yang berubah.",
  },
  paidAfterAll: {
    id: "invoices.dialog.paidAfterAll",
    defaultMessage:
      "Jawaban server tadi tidak sampai, tapi pembayarannya sudah tercatat.",
  },
  unknown: {
    id: "invoices.dialog.unknown",
    defaultMessage:
      "Belum tahu apakah pembayaran ini tercatat. Cek lagi tagihannya. Pembayaran tidak dikirim ulang.",
  },
  paidUnread: {
    id: "invoices.dialog.paidUnread",
    defaultMessage:
      "Pembayaran ini sudah dicatat lebih dulu, tapi detailnya belum bisa dibaca.",
  },
  totalUnread: {
    id: "invoices.dialog.totalUnread",
    defaultMessage:
      "Total tagihan baru saja berubah, dan total yang baru belum bisa dibaca.",
  },
  unread: {
    id: "invoices.dialog.unread",
    defaultMessage: "Tagihan ini perlu dibaca dulu sebelum ditandai lunas.",
  },
  received: {
    id: "invoices.dialog.received",
    defaultMessage: "Transfer diterima",
  },
  reference: {
    id: "invoices.dialog.reference",
    defaultMessage: "Referensi bank",
  },
  noReference: {
    id: "invoices.dialog.noReference",
    defaultMessage: "Tidak dicatat",
  },
  cancel: { id: "invoices.dialog.cancel", defaultMessage: "Batal" },
  close: { id: "invoices.dialog.close", defaultMessage: "Tutup" },
  readAgain: { id: "invoices.dialog.readAgain", defaultMessage: "Cek lagi" },
});
const paidAfterAllAndMovedMessage = defineMessage<{ period: string }>({
  id: "invoices.dialog.paidAfterAllAndMoved",
  defaultMessage:
    "Jawaban server tadi tidak sampai, tapi pembayarannya sudah tercatat. Periode menjadi {period}.",
});
type NumberValues = { number: string };
const titleMessage = defineMessage<NumberValues>({
  id: "invoices.dialog.title",
  defaultMessage: "Tandai {number} lunas?",
});
const paidTitleMessage = defineMessage<NumberValues>({
  id: "invoices.dialog.paidTitle",
  defaultMessage: "{number} sudah lunas",
});
const unreadTitleMessage = defineMessage<NumberValues>({
  id: "invoices.dialog.unreadTitle",
  defaultMessage: "{number} belum bisa dibaca",
});

/** For an invoice that cannot be read after a try to pay, or before the first. */
function whatIsKnown(failure: Error | null) {
  if (isUnclear(failure)) return messages.unknown;
  if (failure instanceof ApiError && failure.hasCode("E-700013")) {
    return messages.paidUnread;
  }
  if (failure instanceof ApiError && failure.hasCode("E-700014")) {
    return messages.totalUnread;
  }
  return messages.unread;
}

type MarkPaidDialogProps = {
  /** As the list has it. The dialog reads it again. */
  invoice: PlatformInvoice;
  onClose: () => void;
};

export function MarkPaidDialog({
  invoice: listed,
  onClose,
}: MarkPaidDialogProps) {
  const intl = useIntl();
  const payment = usePayment(listed, onClose);
  const { invoice, readError, failure, close } = payment;
  // Outlives the form, which goes away while the invoice cannot be read again.
  const [typed, setTyped] = useState<PaymentValues>({
    paidOn: null,
    reference: "",
  });
  const number = { number: listed.number };

  if (readError) {
    return (
      <Dialog
        title={intl.formatMessage(unreadTitleMessage, number)}
        description={intl.formatMessage(whatIsKnown(failure))}
        onClose={close}
      >
        <FailureBanner error={readError} />
        <DialogFooter>
          <Button variant="secondary" onPress={close}>
            <FormattedMessage {...messages.close} />
          </Button>
          <Button isPending={payment.isReading} onPress={payment.readAgain}>
            <FormattedMessage {...messages.readAgain} />
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }

  if (invoice?.status === "paid") {
    const { isLostTryRecorded, movedPeriod: period } = payment;
    return (
      <Dialog
        title={intl.formatMessage(paidTitleMessage, number)}
        description={
          !isLostTryRecorded
            ? intl.formatMessage(messages.paidBefore)
            : period === null
              ? intl.formatMessage(messages.paidAfterAll)
              : intl.formatMessage(paidAfterAllAndMovedMessage, { period })
        }
        onClose={close}
      >
        <InvoiceSummary invoice={invoice}>
          {invoice.paidAt !== null && (
            <Detail name={intl.formatMessage(messages.received)}>
              <FormattedDate value={invoice.paidAt} dateStyle="medium" />
            </Detail>
          )}
          <Detail name={intl.formatMessage(messages.reference)}>
            {invoice.paymentReference ?? (
              <FormattedMessage {...messages.noReference} />
            )}
          </Detail>
        </InvoiceSummary>
        <DialogFooter>
          <Button variant="secondary" onPress={close}>
            <FormattedMessage {...messages.close} />
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }

  return (
    <Dialog
      title={intl.formatMessage(titleMessage, number)}
      description={intl.formatMessage(messages.intro)}
      isBusy={payment.isPaying}
      onClose={close}
    >
      {invoice ? (
        <PaymentForm
          // Another total needs an act of its own: a new form without a date,
          // which stops the second half of a double click. Only after the
          // payment, when the date can take the focus.
          key={payment.isPaying ? payment.seenTotal : invoice.total}
          invoice={invoice}
          seenTotal={payment.seenTotal}
          failure={failure}
          typed={
            invoice.total === payment.seenTotal
              ? typed
              : { ...typed, paidOn: null }
          }
          isPaying={payment.isPaying}
          onPay={(transfer, values) => {
            setTyped(values);
            return payment.pay(transfer);
          }}
          onCancel={close}
        />
      ) : (
        <>
          <Spinner />
          <DialogFooter>
            <Button variant="secondary" onPress={close}>
              <FormattedMessage {...messages.cancel} />
            </Button>
          </DialogFooter>
        </>
      )}
    </Dialog>
  );
}
