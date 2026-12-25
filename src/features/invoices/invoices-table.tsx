import {
  defineMessage,
  defineMessages,
  FormattedDate,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { SubscriptionState } from "../../components/subscription-state.tsx";
import type { PaginationProps } from "../../components/ui/table/pagination.tsx";
import { RowLink } from "../../components/ui/table/row-link.tsx";
import { Table } from "../../components/ui/table/table.tsx";
import { TwoLines } from "../../components/ui/table/two-lines.tsx";
import type { PlatformInvoice } from "../../lib/api/generated/model/index.valibot.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import { lastMoment } from "../../lib/wib.ts";
import {
  BuyerName,
  DueDate,
  InvoiceNumber,
  InvoicePeriod,
  InvoiceState,
  type MarkPaid,
} from "./invoice-cells.tsx";
import type { InvoicesView } from "./invoices-search.ts";
import styles from "./invoices-table.module.css";

const messages = defineMessages({
  caption: { id: "invoices.table.caption", defaultMessage: "Tagihan" },
  number: { id: "invoices.table.number", defaultMessage: "Tagihan" },
  shop: { id: "invoices.table.shop", defaultMessage: "Toko" },
  shopState: { id: "invoices.table.shopState", defaultMessage: "Status toko" },
  received: {
    id: "invoices.table.received",
    defaultMessage: "Transfer diterima",
  },
  dueAt: { id: "invoices.table.dueAt", defaultMessage: "Jatuh tempo" },
  total: { id: "invoices.table.total", defaultMessage: "Total" },
  noReference: {
    id: "invoices.table.noReference",
    defaultMessage: "Tanpa referensi",
  },
});
const intervalMessages = defineMessages({
  monthly: { id: "invoices.table.monthly", defaultMessage: "Bulanan" },
  yearly: { id: "invoices.table.yearly", defaultMessage: "Tahunan" },
});
const stateMessage = defineMessage({
  id: "invoices.table.state",
  defaultMessage: "Status tagihan",
});

type InvoicesTableProps = {
  view: InvoicesView;
  /** Left out until the first answer. */
  invoices?: PlatformInvoice[];
  isOutdated?: boolean;
  pagination?: PaginationProps;
  /** Left out for a role that may not do it. */
  onMarkPaid?: MarkPaid;
};

/** The invoices of all shops. A row opens the shop. */
export function InvoicesTable({
  view,
  invoices,
  isOutdated,
  pagination,
  onMarkPaid,
}: InvoicesTableProps) {
  const intl = useIntl();
  const isPaidView = view === "paid";
  // Among open invoices only the button has something to say.
  const hasState = view === "all" || (view === "open" && onMarkPaid);
  return (
    <Table
      caption={intl.formatMessage(messages.caption)}
      minWidth={944}
      isLoading={invoices === undefined}
      isOutdated={isOutdated}
      pagination={pagination}
    >
      <thead>
        <tr>
          <th scope="col" className={styles.number}>
            <FormattedMessage {...messages.number} />
          </th>
          <th scope="col">
            <FormattedMessage {...messages.shop} />
          </th>
          {isPaidView ? (
            <th scope="col" className={styles.received}>
              <FormattedMessage {...messages.received} />
            </th>
          ) : (
            <th scope="col" className={styles.shopState}>
              <FormattedMessage {...messages.shopState} />
            </th>
          )}
          <th
            scope="col"
            className={`${styles.dueAt} ${view === "all" ? styles.paidOn : ""}`}
          >
            <FormattedMessage {...messages.dueAt} />
          </th>
          <th scope="col" className={styles.total}>
            <FormattedMessage {...messages.total} />
          </th>
          {hasState && (
            <th
              scope="col"
              aria-label={intl.formatMessage(stateMessage)}
              className={styles.state}
            />
          )}
        </tr>
      </thead>
      <tbody>
        {invoices?.map((invoice) => (
          <tr key={invoice.id}>
            <th scope="row">
              <InvoiceNumber invoice={invoice} />
            </th>
            <td className={styles.shop}>
              <TwoLines
                detail={
                  <>
                    <FormattedMessage
                      {...intervalMessages[invoice.billingInterval]}
                    />
                    {" · "}
                    <InvoicePeriod invoice={invoice} />
                  </>
                }
              >
                <RowLink
                  to="/shops/$tenantId"
                  params={{ tenantId: invoice.tenant.id }}
                >
                  {invoice.tenant.name}
                </RowLink>
                <BuyerName invoice={invoice} />
              </TwoLines>
            </td>
            <td>
              {isPaidView ? (
                <Received invoice={invoice} />
              ) : (
                <SubscriptionState
                  state={
                    invoice.tenant.suspendedAt
                      ? "suspended"
                      : invoice.tenant.subscriptionStatus.state
                  }
                />
              )}
            </td>
            <td>
              {isPaidView ? (
                <FormattedDate
                  value={lastMoment(invoice.dueAt)}
                  dateStyle="medium"
                />
              ) : (
                <DueDate invoice={invoice} />
              )}
            </td>
            <td className={styles.total}>{formatRupiah(invoice.total)}</td>
            {hasState && (
              <td className={styles.state}>
                <InvoiceState invoice={invoice} onMarkPaid={onMarkPaid} />
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/** The date and the reference of the transfer, as the bank statement has them. */
function Received({ invoice }: { invoice: PlatformInvoice }) {
  if (invoice.paidAt === null) return null;
  return (
    <TwoLines
      detail={
        // The server command takes a payment without a reference.
        invoice.paymentReference ?? (
          <FormattedMessage {...messages.noReference} />
        )
      }
    >
      <FormattedDate value={invoice.paidAt} dateStyle="medium" />
    </TwoLines>
  );
}
