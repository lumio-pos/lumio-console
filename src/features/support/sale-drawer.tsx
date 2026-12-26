import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { LoadedContent } from "../../components/loaded-content.tsx";
import {
  Detail,
  DetailList,
} from "../../components/ui/detail-list/detail-list.tsx";
import { Drawer } from "../../components/ui/drawer/drawer.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import {
  getPlatformSupportSale,
  useGetPlatformSupportSale,
} from "../../lib/api/generated/endpoints.ts";
import type {
  Sale,
  SaleSummary,
} from "../../lib/api/generated/model/index.valibot.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import { formatMoment } from "./moment.ts";
import { readOnce, useReadUnderAccess } from "./read-under-access.ts";
import styles from "./sale-drawer.module.css";
import { StaffPin } from "./staff-pin.tsx";
import { describeTender } from "./tenders.ts";

const messages = defineMessages({
  failed: {
    id: "support.sale.failed",
    defaultMessage: "Penjualan ini belum bisa dibuka",
  },
  order: { id: "support.sale.order", defaultMessage: "Pesanan" },
  discount: { id: "support.sale.discount", defaultMessage: "Diskon" },
  tax: { id: "support.sale.tax", defaultMessage: "Pajak" },
  total: { id: "support.sale.total", defaultMessage: "Total" },
  payment: { id: "support.sale.payment", defaultMessage: "Pembayaran" },
  staff: { id: "support.sale.staff", defaultMessage: "Kasir" },
  refunded: { id: "support.sale.refunded", defaultMessage: "Sudah direfund" },
  receivedAt: { id: "support.sale.receivedAt", defaultMessage: "Masuk server" },
});

type SaleDrawerProps = {
  tenantId: string;
  /** The row that was pressed. */
  sale: SaleSummary;
  outletName: string;
  onClose: () => void;
};

export function SaleDrawer({
  tenantId,
  sale,
  outletName,
  onClose,
}: SaleDrawerProps) {
  const intl = useIntl();
  const readUnderAccess = useReadUnderAccess(tenantId);
  const query = useGetPlatformSupportSale(tenantId, sale.id, {
    query: {
      ...readOnce,
      queryFn: ({ signal }) =>
        readUnderAccess(() =>
          getPlatformSupportSale(tenantId, sale.id, { signal }),
        ),
    },
  });
  return (
    <Drawer
      title={sale.receiptNumber}
      description={[
        formatMoment(intl, sale.soldAt),
        outletName,
        sale.deviceName,
      ].join(" · ")}
      onClose={onClose}
    >
      <LoadedContent
        query={query}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<Spinner />}
      >
        {({ result }) => <SaleDetails sale={result} />}
      </LoadedContent>
    </Drawer>
  );
}

function SaleDetails({ sale }: { sale: Sale }) {
  const intl = useIntl();
  const { lines, discountAmount, taxAmount, isTaxInclusive, refunds } = sale;
  const refunded = refunds.reduce((sum, refund) => sum + refund.totalAmount, 0);
  return (
    <>
      <section className={styles.order}>
        <h3 className={`lumio-text-title-m ${styles.title}`}>
          <FormattedMessage {...messages.order} />
        </h3>
        <dl className={`lumio-text-body-m ${styles.amounts}`}>
          {lines.map(({ id, quantity, itemName, modifiers, lineAmount }) => (
            <div key={id} className={styles.line}>
              <dt>
                {intl.formatNumber(quantity)} × {itemName}
                {modifiers.length > 0 && (
                  <span className={`lumio-text-caption ${styles.modifiers}`}>
                    {modifiers.map(({ name }) => name).join(", ")}
                  </span>
                )}
              </dt>
              <dd>{formatRupiah(lineAmount)}</dd>
            </div>
          ))}
          {discountAmount > 0 && (
            <div className={styles.line}>
              <dt>
                <FormattedMessage {...messages.discount} />
              </dt>
              <dd>−{formatRupiah(discountAmount)}</dd>
            </div>
          )}
          {/* A tax inside the prices is in the amounts above already. */}
          {taxAmount > 0 && !isTaxInclusive && (
            <div className={styles.line}>
              <dt>
                <FormattedMessage {...messages.tax} />
              </dt>
              <dd>{formatRupiah(taxAmount)}</dd>
            </div>
          )}
          <div className={`${styles.line} ${styles.total}`}>
            <dt>
              <FormattedMessage {...messages.total} />
            </dt>
            <dd>{formatRupiah(sale.totalAmount)}</dd>
          </div>
        </dl>
      </section>
      <DetailList>
        <Detail name={intl.formatMessage(messages.payment)}>
          {sale.tenders.length > 0
            ? sale.tenders.map((tender) => (
                <div key={tender.id}>{describeTender(intl, tender)}</div>
              ))
            : "—"}
        </Detail>
        {refunded > 0 && (
          <Detail name={intl.formatMessage(messages.refunded)}>
            {formatRupiah(refunded)}
          </Detail>
        )}
        <Detail name={intl.formatMessage(messages.staff)}>
          {sale.staffName ?? "—"}
        </Detail>
        <StaffPin />
        <Detail name={intl.formatMessage(messages.receivedAt)}>
          {formatMoment(intl, sale.receivedAt)}
        </Detail>
      </DetailList>
    </>
  );
}
