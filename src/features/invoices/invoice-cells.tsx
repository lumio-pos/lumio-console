import { VisuallyHidden } from "react-aria-components";
import {
  defineMessage,
  defineMessages,
  FormattedDate,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { DaysLeft } from "../../components/days-left.tsx";
import { Badge } from "../../components/ui/badge/badge.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { TwoLines } from "../../components/ui/table/two-lines.tsx";
import type { PlatformInvoice } from "../../lib/api/generated/model/index.valibot.ts";
import { formatPeriod } from "../../lib/period.ts";
import { dateInWib, lastMoment } from "../../lib/wib.ts";
import styles from "./invoice-cells.module.css";

const messages = defineMessages({
  open: { id: "invoices.state.open", defaultMessage: "Belum dibayar" },
  paid: { id: "invoices.state.paid", defaultMessage: "Lunas" },
  unknown: { id: "invoices.state.unknown", defaultMessage: "Tidak dikenal" },
  markPaid: { id: "invoices.markPaid", defaultMessage: "Tandai lunas" },
});
const issuedMessage = defineMessage<{ date: Date }>({
  id: "invoices.issued",
  defaultMessage: "Terbit {date, date, medium}",
});
const paidOnMessage = defineMessage<{ date: string }>({
  id: "invoices.paidOn",
  defaultMessage: "Dibayar {date}",
});
const buyerNameMessage = defineMessage<{ name: string }>({
  id: "invoices.buyerName",
  defaultMessage: "Di tagihan: {name}",
});

type InvoiceProps = { invoice: PlatformInvoice };

export function InvoiceNumber({ invoice }: InvoiceProps) {
  return (
    <TwoLines
      detail={
        <FormattedMessage
          {...issuedMessage}
          values={{ date: new Date(invoice.issuedAt) }}
        />
      }
    >
      {invoice.number}
    </TwoLines>
  );
}

/** The name of a shop on its invoice, when the shop has another one by now. */
export function BuyerName({ invoice: { buyerName, tenant } }: InvoiceProps) {
  if (buyerName === tenant.name) return null;
  return (
    <div className={`lumio-text-caption ${styles.buyerName}`}>
      <FormattedMessage {...buyerNameMessage} values={{ name: buyerName }} />
    </div>
  );
}

/** "1–31 Jan 2027" */
export function InvoicePeriod({ invoice }: InvoiceProps) {
  return formatPeriod(useIntl(), invoice.periodStart, invoice.periodEnd);
}

/** The last day to pay, and how far it is or when the money came. */
export function DueDate({ invoice }: InvoiceProps) {
  const lastDay = lastMoment(invoice.dueAt);
  return (
    <TwoLines detail={<DueDetail invoice={invoice} lastDay={lastDay} />}>
      <FormattedDate value={lastDay} dateStyle="medium" />
    </TwoLines>
  );
}

function DueDetail({
  invoice: { status, paidAt },
  lastDay,
}: InvoiceProps & { lastDay: Date }) {
  const intl = useIntl();
  if (paidAt !== null) {
    // A shop that is not active can pay a year late.
    const isSameYear = yearInWib(new Date(paidAt)) === yearInWib(lastDay);
    return (
      <FormattedMessage
        {...paidOnMessage}
        values={{
          date: intl.formatDate(
            paidAt,
            isSameYear
              ? { day: "numeric", month: "short" }
              : { dateStyle: "medium" },
          ),
        }}
      />
    );
  }
  return status === "open" ? <DaysLeft date={lastDay} /> : null;
}

function yearInWib(instant: Date): string {
  return dateInWib(instant).slice(0, 4);
}

export type MarkPaid = (invoice: PlatformInvoice) => void;

type InvoiceStateProps = InvoiceProps & {
  /** Left out for a role that may not do it. */
  onMarkPaid?: MarkPaid;
};

/** The button that marks an open invoice paid, or else the state. */
export function InvoiceState({ invoice, onMarkPaid }: InvoiceStateProps) {
  if (invoice.status === "paid") {
    return (
      <Badge tone="success">
        <FormattedMessage {...messages.paid} />
      </Badge>
    );
  }
  // The API can add a status, which is not one to pay.
  if (invoice.status !== "open") {
    return (
      <Badge tone="neutral">
        <FormattedMessage {...messages.unknown} />
      </Badge>
    );
  }
  if (!onMarkPaid) {
    return (
      <Badge tone="neutral">
        <FormattedMessage {...messages.open} />
      </Badge>
    );
  }
  return (
    <Button
      variant="secondary"
      size="small"
      onPress={() => onMarkPaid(invoice)}
    >
      <FormattedMessage {...messages.markPaid} />
      {/* Every row has this button. */}
      <VisuallyHidden> {invoice.number}</VisuallyHidden>
    </Button>
  );
}
