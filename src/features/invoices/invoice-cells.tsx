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
import { lastDayOfPeriod, lastMoment } from "../../lib/wib.ts";

const messages = defineMessages({
  open: { id: "invoices.state.open", defaultMessage: "Belum dibayar" },
  paid: { id: "invoices.state.paid", defaultMessage: "Lunas" },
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

/** "1–31 Jan 2027" */
export function InvoicePeriod({ invoice }: InvoiceProps) {
  const intl = useIntl();
  return (
    intl
      .formatDateTimeRange(
        new Date(invoice.periodStart),
        lastDayOfPeriod(invoice.periodEnd),
        { dateStyle: "medium" },
      )
      // Between two months some browsers put blanks around the dash.
      .replace(/\s*–\s*/, "–")
  );
}

/** The last day to pay, and how far it is or when the money came. */
export function DueDate({ invoice: { dueAt, paidAt } }: InvoiceProps) {
  const intl = useIntl();
  const lastDay = lastMoment(dueAt);
  return (
    <TwoLines
      detail={
        paidAt === null ? (
          <DaysLeft date={lastDay} />
        ) : (
          <FormattedMessage
            {...paidOnMessage}
            values={{
              date: intl.formatDate(paidAt, { day: "numeric", month: "short" }),
            }}
          />
        )
      }
    >
      <FormattedDate value={lastDay} dateStyle="medium" />
    </TwoLines>
  );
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
