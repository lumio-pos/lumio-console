import { useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { defineMessage, type IntlShape, useIntl } from "react-intl";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  useGetPlatformInvoice,
  useMarkPlatformInvoicePaid,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformInvoice,
  PlatformInvoiceMarkPaid,
} from "../../lib/api/generated/model/index.valibot.ts";
import { ApiError, type ErrorCode } from "../../lib/api/request.ts";
import { formatPeriod } from "../../lib/period.ts";
import { dateInWib } from "../../lib/wib.ts";
import {
  readAgain,
  removeInvoice,
  showPaidInvoice,
} from "./refresh-invoice.ts";

const goneMessage = defineMessage({
  id: "invoices.payment.gone",
  defaultMessage: "Data ini sudah tidak ada",
});
const paidMessage = defineMessage<{ number: string; shop: string }>({
  id: "invoices.payment.paid",
  defaultMessage: "{number} dari {shop} sudah lunas",
});
const paidAndMovedMessage = defineMessage<{
  number: string;
  shop: string;
  period: string;
}>({
  id: "invoices.payment.paidAndMoved",
  defaultMessage: "{number} dari {shop} sudah lunas. Periode menjadi {period}.",
});

/** The refusals after which the invoice is not the one on the screen. */
const outdatedInvoiceCodes: ErrorCode[] = ["E-700012", "E-700013", "E-700014"];

/** The request may have been done, or the answer comes from no API at all. */
export function isUnclear(error: Error | null): boolean {
  return (
    error !== null &&
    (!(error instanceof ApiError) || error.isWithoutClearAnswer)
  );
}

/** As the API takes it. The total is the one on the screen. */
export type Transfer = { paidOn: string; reference: string };

/** Somebody else can have paid the invoice with another transfer. */
function isRecorded(
  { paidOn, reference }: Transfer,
  { paidAt, paymentReference }: PlatformInvoice,
): boolean {
  return (
    paidAt !== null &&
    dateInWib(new Date(paidAt)) === paidOn &&
    paymentReference === reference
  );
}

/** The period after the payment, or null when it is still the one from before. */
function movedPeriod(
  intl: IntlShape,
  before: PlatformInvoice,
  after: PlatformInvoice,
): string | null {
  const period = formatPeriod(intl, after.periodStart, after.periodEnd);
  return period === formatPeriod(intl, before.periodStart, before.periodEnd)
    ? null
    : period;
}

/**
 * Marks one invoice paid. It sends only when `pay` is called, once for each
 * call, and after an answer that is not clear it reads the invoice instead of
 * sending again.
 */
export function usePayment(listed: PlatformInvoice, onClose: () => void) {
  const intl = useIntl();
  const showToast = useToast();
  const queryClient = useQueryClient();
  const { data, error, isFetching, refetch } = useGetPlatformInvoice(
    listed.id,
    {
      query: {
        // Read at each opening. After that the amount changes only together
        // with a word about it, and not when the person comes back from the
        // window of the bank.
        gcTime: 0,
        staleTime: Infinity,
      },
    },
  );
  const { mutateAsync } = useMarkPlatformInvoicePaid();
  // Beside the state, which a second press in the same moment does not see yet.
  const isSent = useRef(false);
  const [isPaying, setIsPaying] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  // Each can still arrive, even after the invoice was read as open.
  const [lostTries, setLostTries] = useState<Transfer[]>([]);
  // As it was before it was last read.
  const [seen, setSeen] = useState(listed);
  const invoice = data?.result;

  async function pay(transfer: Transfer): Promise<Error | null> {
    if (isSent.current || !invoice) return null;
    isSent.current = true;
    setIsPaying(true);
    setFailure(null);
    setSeen(invoice);
    const payment: PlatformInvoiceMarkPaid = {
      ...transfer,
      total: invoice.total,
    };
    try {
      const { result } = await mutateAsync({
        invoiceId: invoice.id,
        data: payment,
      });
      showPaidInvoice(queryClient, result);
      const names = { number: result.number, shop: result.tenant.name };
      const period = movedPeriod(intl, invoice, result);
      showToast(
        period === null
          ? intl.formatMessage(paidMessage, names)
          : intl.formatMessage(paidAndMovedMessage, { ...names, period }),
      );
      onClose();
      return null;
    } catch (thrown) {
      const refusal = thrown as Error;
      if (isUnclear(refusal)) setLostTries((last) => [...last, transfer]);
      const isOutdated =
        refusal instanceof ApiError &&
        outdatedInvoiceCodes.some((code) => refusal.hasCode(code));
      if (isUnclear(refusal) || isOutdated) await refetch();
      isSent.current = false;
      // At once, because the form moves the focus to a field that is off until
      // then.
      flushSync(() => {
        setIsPaying(false);
        setFailure(refusal);
      });
      return refusal;
    }
  }

  function close() {
    if (invoice?.status === "paid") {
      showPaidInvoice(queryClient, invoice);
    } else if (failure || (invoice && invoice.total !== listed.total)) {
      readAgain(queryClient, listed);
    }
    onClose();
  }

  const isGone = error?.hasCode("E-700012") ?? false;
  const leaveGoneInvoice = useEffectEvent(() => {
    removeInvoice(queryClient, listed);
    showToast(intl.formatMessage(goneMessage), "neutral");
    onClose();
  });
  useEffect(() => {
    if (isGone) leaveGoneInvoice();
  }, [isGone]);

  // Back would close the dialog, and nobody would see how the payment ended.
  // The end of the session still leads to the sign-in.
  useBlocker({
    disabled: !isPaying,
    shouldBlockFn: ({ next }) => next.pathname !== "/sign-in",
  });

  return {
    invoice,
    /** Why the invoice could not be read, at first or again. */
    readError: error,
    isReading: isFetching,
    readAgain: () => void refetch(),
    pay,
    isPaying,
    /** How the last try to pay ended. */
    failure,
    /** A try whose answer got lost has paid the invoice. */
    isLostTryRecorded:
      invoice !== undefined &&
      lostTries.some((transfer) => isRecorded(transfer, invoice)),
    /** The new period, when the invoice has another one than before. */
    movedPeriod: invoice ? movedPeriod(intl, seen, invoice) : null,
    /** The total before the invoice was last read. */
    seenTotal: seen.total,
    close,
  };
}
