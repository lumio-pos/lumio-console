import { useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import emptySearch from "../../assets/empty-search.svg";
import { StateCard } from "../../components/layout/state-card.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { Badge } from "../../components/ui/badge/badge.tsx";
import type { LoadMoreProps } from "../../components/ui/table/load-more.tsx";
import { Table } from "../../components/ui/table/table.tsx";
import { TwoLines } from "../../components/ui/table/two-lines.tsx";
import {
  getListPlatformSupportSalesQueryKey,
  listPlatformSupportSales,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformTenantOutlet,
  SaleSummary,
} from "../../lib/api/generated/model/index.valibot.ts";
import { PAGE_SIZE } from "../../lib/paged-list.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import { addDays, dateInWib } from "../../lib/wib.ts";
import { formatMoment } from "./moment.ts";
import { useReadUnderAccess } from "./read-under-access.ts";
import { RowButton } from "./row-button.tsx";
import { SaleDrawer } from "./sale-drawer.tsx";
import type { SalesPeriod } from "./sales-search.ts";
import styles from "./support-sales.module.css";
import { tenderNames } from "./tenders.ts";
import { useCursorList } from "./use-cursor-list.ts";

const messages = defineMessages({
  caption: { id: "support.salesTable.caption", defaultMessage: "Penjualan" },
  receipt: { id: "support.salesTable.receipt", defaultMessage: "Struk" },
  outlet: { id: "support.salesTable.outlet", defaultMessage: "Outlet" },
  staff: { id: "support.salesTable.staff", defaultMessage: "Kasir" },
  payment: { id: "support.salesTable.payment", defaultMessage: "Pembayaran" },
  total: { id: "support.salesTable.total", defaultMessage: "Total" },
  status: { id: "support.salesTable.status", defaultMessage: "Status" },
  failed: {
    id: "support.salesTable.failed",
    defaultMessage: "Daftar penjualan belum bisa dibuka",
  },
  emptyTitle: {
    id: "support.salesTable.empty.title",
    defaultMessage: "Tidak ada penjualan",
  },
  empty: {
    id: "support.salesTable.empty",
    defaultMessage:
      "Tidak ada penjualan di outlet dan tanggal ini. Coba pilih yang lain.",
  },
});
const statusMessages = defineMessages({
  paid: { id: "support.saleStatus.paid", defaultMessage: "Lunas" },
  partially_refunded: {
    id: "support.saleStatus.partiallyRefunded",
    defaultMessage: "Refund sebagian",
  },
  refunded: {
    id: "support.saleStatus.refunded",
    defaultMessage: "Refund penuh",
  },
  unknown: {
    id: "support.saleStatus.unknown",
    defaultMessage: "Status tidak dikenal",
  },
});

/**
 * The first and the last day of a period. One that goes up to today has no last
 * day, because it is tomorrow already for an outlet in the east when it is
 * still today in WIB.
 */
function daysOf(period: SalesPeriod): { from: string; to?: string } {
  const dayBefore = (days: number) => dateInWib(addDays(new Date(), -days));
  switch (period) {
    case "today":
      return { from: dayBefore(0) };
    case "yesterday":
      return { from: dayBefore(1), to: dayBefore(1) };
    case "week":
      return { from: dayBefore(6) };
    case "month":
      return { from: dayBefore(29) };
  }
}

type SupportSalesProps = {
  tenantId: string;
  outlets: PlatformTenantOutlet[];
  outletId: string | undefined;
  period: SalesPeriod;
};

export function SupportSales({
  tenantId,
  outlets,
  outletId,
  period,
}: SupportSalesProps) {
  const intl = useIntl();
  const readUnderAccess = useReadUnderAccess(tenantId);
  const [opened, setOpened] = useState<SaleSummary | null>(null);
  // Fixed, because at midnight another day would be read, and logged, without
  // anybody asking for it.
  const [days] = useState(() => daysOf(period));
  const filters = {
    outletId,
    businessDateFrom: days.from,
    businessDateTo: days.to,
  };
  const { query, loadMore } = useCursorList(
    getListPlatformSupportSalesQueryKey(tenantId, filters),
    (cursor, signal) =>
      readUnderAccess(() =>
        listPlatformSupportSales(
          tenantId,
          { ...filters, cursor, limit: PAGE_SIZE },
          { signal },
        ),
      ),
  );
  const outletName = (sale: SaleSummary) =>
    outlets.find(({ id }) => id === sale.outletId)?.name ?? "—";

  return (
    <>
      <LoadedContent
        query={query}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<SalesTable outletName={outletName} onOpen={setOpened} />}
      >
        {(sales) =>
          sales.length > 0 ? (
            <SalesTable
              sales={sales}
              outletName={outletName}
              loadMore={loadMore}
              onOpen={setOpened}
            />
          ) : (
            <StateCard
              illustration={emptySearch}
              title={intl.formatMessage(messages.emptyTitle)}
              headingLevel={2}
            >
              <FormattedMessage {...messages.empty} />
            </StateCard>
          )
        }
      </LoadedContent>
      {opened && (
        <SaleDrawer
          tenantId={tenantId}
          sale={opened}
          outletName={outletName(opened)}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  );
}

type SalesTableProps = {
  /** Left out until the first answer. */
  sales?: SaleSummary[];
  outletName: (sale: SaleSummary) => string;
  loadMore?: LoadMoreProps;
  onOpen: (sale: SaleSummary) => void;
};

function SalesTable({ sales, outletName, loadMore, onOpen }: SalesTableProps) {
  const intl = useIntl();
  return (
    <Table
      caption={intl.formatMessage(messages.caption)}
      minWidth={984}
      isLoading={sales === undefined}
      loadMore={loadMore}
    >
      <thead>
        <tr>
          <th scope="col">
            <FormattedMessage {...messages.receipt} />
          </th>
          <th scope="col" className={styles.outlet}>
            <FormattedMessage {...messages.outlet} />
          </th>
          <th scope="col" className={styles.staff}>
            <FormattedMessage {...messages.staff} />
          </th>
          <th scope="col" className={styles.payment}>
            <FormattedMessage {...messages.payment} />
          </th>
          <th scope="col" className={styles.total}>
            <FormattedMessage {...messages.total} />
          </th>
          <th scope="col" className={styles.status}>
            <FormattedMessage {...messages.status} />
          </th>
        </tr>
      </thead>
      <tbody>
        {sales?.map((sale) => (
          <tr key={sale.id}>
            <th scope="row">
              <TwoLines
                detail={formatMoment(intl, sale.soldAt, { isShort: true })}
              >
                <RowButton onPress={() => onOpen(sale)}>
                  {sale.receiptNumber}
                </RowButton>
              </TwoLines>
            </th>
            <td>
              <TwoLines detail={sale.deviceName}>{outletName(sale)}</TwoLines>
            </td>
            <td>{sale.staffName ?? "—"}</td>
            <td>{tenderNames(intl, sale.tenders)}</td>
            <td className={styles.total}>{formatRupiah(sale.totalAmount)}</td>
            <td>
              <Badge tone={sale.status === "paid" ? "success" : "neutral"}>
                <FormattedMessage
                  {...statusMessages[
                    // A newer API can have more.
                    Object.hasOwn(statusMessages, sale.status)
                      ? sale.status
                      : "unknown"
                  ]}
                />
              </Badge>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
