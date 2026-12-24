import { useId, useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { Table } from "../../components/ui/table/table.tsx";
import { useListPlatformInvoices } from "../../lib/api/generated/endpoints.ts";
import type { PlatformInvoice } from "../../lib/api/generated/model/index.valibot.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import {
  DueDate,
  InvoiceNumber,
  InvoicePeriod,
  InvoiceState,
  type MarkPaid,
} from "./invoice-cells.tsx";
import { MarkPaidDialog } from "./mark-paid-dialog.tsx";
import styles from "./shop-invoices.module.css";

const messages = defineMessages({
  title: { id: "invoices.shop.title", defaultMessage: "Tagihan" },
  failed: {
    id: "invoices.shop.failed",
    defaultMessage: "Tagihan toko ini belum bisa dibuka",
  },
  none: { id: "invoices.shop.none", defaultMessage: "Belum ada tagihan." },
  number: { id: "invoices.shop.number", defaultMessage: "Tagihan" },
  period: { id: "invoices.shop.period", defaultMessage: "Periode" },
  dueAt: { id: "invoices.shop.dueAt", defaultMessage: "Jatuh tempo" },
  total: { id: "invoices.shop.total", defaultMessage: "Total" },
  state: { id: "invoices.shop.state", defaultMessage: "Status tagihan" },
});

/** The most that the API gives at once, and 16 years of monthly invoices. */
const ALL = 200;

type ShopInvoicesProps = {
  tenantId: string;
  canView: boolean;
  canMarkPaid: boolean;
};

/** The invoices of one shop, the newest first. */
export function ShopInvoices({
  tenantId,
  canView,
  canMarkPaid,
}: ShopInvoicesProps) {
  const intl = useIntl();
  const titleId = useId();
  const [paying, setPaying] = useState<PlatformInvoice | null>(null);
  const invoices = useListPlatformInvoices(
    { tenantId, pageSize: ALL, sort: "-dueAt" },
    { query: { enabled: canView } },
  );

  return (
    <>
      {canView && (
        <section aria-labelledby={titleId} className={styles.section}>
          <h2 id={titleId} className={`lumio-text-title-m ${styles.title}`}>
            <FormattedMessage {...messages.title} />
          </h2>
          <LoadedContent
            query={invoices}
            failureTitle={intl.formatMessage(messages.failed)}
            pending={<ShopInvoicesTable />}
          >
            {({ result }) =>
              result.length > 0 ? (
                <ShopInvoicesTable
                  invoices={result}
                  onMarkPaid={canMarkPaid ? setPaying : undefined}
                />
              ) : (
                <p className={`lumio-text-body-m ${styles.none}`}>
                  <FormattedMessage {...messages.none} />
                </p>
              )
            }
          </LoadedContent>
        </section>
      )}
      {/* Stays when the role loses the invoices, to say how the payment ended. */}
      {paying && (
        <MarkPaidDialog invoice={paying} onClose={() => setPaying(null)} />
      )}
    </>
  );
}

type ShopInvoicesTableProps = {
  /** Left out until the first answer. */
  invoices?: PlatformInvoice[];
  onMarkPaid?: MarkPaid;
};

function ShopInvoicesTable({ invoices, onMarkPaid }: ShopInvoicesTableProps) {
  const intl = useIntl();
  return (
    <Table
      caption={intl.formatMessage(messages.title)}
      minWidth={736}
      isLoading={invoices === undefined}
    >
      <thead>
        <tr>
          <th scope="col">
            <FormattedMessage {...messages.number} />
          </th>
          <th scope="col" className={styles.period}>
            <FormattedMessage {...messages.period} />
          </th>
          <th scope="col" className={styles.dueAt}>
            <FormattedMessage {...messages.dueAt} />
          </th>
          <th scope="col" className={styles.total}>
            <FormattedMessage {...messages.total} />
          </th>
          <th
            scope="col"
            aria-label={intl.formatMessage(messages.state)}
            className={styles.state}
          />
        </tr>
      </thead>
      <tbody>
        {invoices?.map((invoice) => (
          <tr key={invoice.id}>
            <th scope="row">
              <InvoiceNumber invoice={invoice} />
            </th>
            <td>
              <InvoicePeriod invoice={invoice} />
            </td>
            <td>
              <DueDate invoice={invoice} />
            </td>
            <td className={styles.total}>{formatRupiah(invoice.total)}</td>
            <td className={styles.state}>
              <InvoiceState invoice={invoice} onMarkPaid={onMarkPaid} />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
