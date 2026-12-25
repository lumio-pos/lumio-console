import type { ReactNode } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import {
  Detail,
  DetailList,
} from "../../components/ui/detail-list/detail-list.tsx";
import type { PlatformInvoice } from "../../lib/api/generated/model/index.valibot.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import { BuyerName } from "./invoice-cells.tsx";
import styles from "./invoice-summary.module.css";

const messages = defineMessages({
  total: { id: "invoices.summary.total", defaultMessage: "Total tagihan" },
  shop: { id: "invoices.summary.shop", defaultMessage: "Toko" },
});

type InvoiceSummaryProps = {
  invoice: PlatformInvoice;
  /** The other lines, each a Detail. */
  children: ReactNode;
};

/** The amount and the shop, for the dialog of a payment. */
export function InvoiceSummary({ invoice, children }: InvoiceSummaryProps) {
  const intl = useIntl();
  return (
    <div className={styles.summary}>
      <div>
        <p className={`lumio-text-body-m ${styles.name}`}>
          <FormattedMessage {...messages.total} />
        </p>
        <p className="lumio-text-headline">{formatRupiah(invoice.total)}</p>
      </div>
      <DetailList>
        <Detail name={intl.formatMessage(messages.shop)}>
          {invoice.tenant.name}
          <BuyerName invoice={invoice} />
        </Detail>
        {children}
      </DetailList>
    </div>
  );
}
