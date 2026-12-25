import { ArrowRightIcon } from "@phosphor-icons/react";
import {
  defineMessage,
  defineMessages,
  FormattedDate,
  FormattedMessage,
  FormattedNumber,
  useIntl,
} from "react-intl";
import { DaysLeft } from "../../components/days-left.tsx";
import { SubscriptionState } from "../../components/subscription-state.tsx";
import type { PaginationProps } from "../../components/ui/table/pagination.tsx";
import { RowLink } from "../../components/ui/table/row-link.tsx";
import { Table } from "../../components/ui/table/table.tsx";
import { TwoLines } from "../../components/ui/table/two-lines.tsx";
import type { PlatformTenant } from "../../lib/api/generated/model/index.valibot.ts";
import { lastMoment } from "../../lib/wib.ts";
import styles from "./shops-table.module.css";

const messages = defineMessages({
  caption: { id: "shops.table.caption", defaultMessage: "Toko" },
  name: { id: "shops.table.name", defaultMessage: "Toko" },
  state: { id: "shops.table.state", defaultMessage: "Status" },
  stateEndsAt: {
    id: "shops.table.stateEndsAt",
    defaultMessage: "Berlaku sampai",
  },
  createdAt: { id: "shops.table.createdAt", defaultMessage: "Terdaftar" },
  outlets: { id: "shops.table.outlets", defaultMessage: "Outlet aktif" },
});
const stoppedMessage = defineMessage<{ date: Date }>({
  id: "shops.table.stopped",
  defaultMessage: "Berhenti {date, date, medium}",
});
const suspendedMessage = defineMessage<{ date: Date }>({
  id: "shops.table.suspended",
  defaultMessage: "Dibekukan {date, date, medium}",
});

type ShopsTableProps = {
  /** Left out until the first answer. */
  shops?: PlatformTenant[];
  isOutdated?: boolean;
  pagination?: PaginationProps;
};

export function ShopsTable({ shops, isOutdated, pagination }: ShopsTableProps) {
  const intl = useIntl();
  return (
    <Table
      caption={intl.formatMessage(messages.caption)}
      minWidth={920}
      isLoading={shops === undefined}
      isOutdated={isOutdated}
      pagination={pagination}
    >
      <thead>
        <tr>
          <th scope="col">
            <FormattedMessage {...messages.name} />
          </th>
          <th scope="col" className={styles.state}>
            <FormattedMessage {...messages.state} />
          </th>
          <th scope="col" className={styles.stateEndsAt}>
            <FormattedMessage {...messages.stateEndsAt} />
          </th>
          <th scope="col" className={styles.createdAt}>
            <FormattedMessage {...messages.createdAt} />
          </th>
          <th scope="col" className={styles.outlets}>
            <FormattedMessage {...messages.outlets} />
          </th>
          <td className={styles.arrow} />
        </tr>
      </thead>
      <tbody>
        {shops?.map((shop) => (
          <tr key={shop.id}>
            <th scope="row">
              <RowLink to="/shops/$tenantId" params={{ tenantId: shop.id }}>
                {shop.name}
              </RowLink>
            </th>
            <td>
              <SubscriptionState
                state={
                  shop.suspendedAt ? "suspended" : shop.subscriptionStatus.state
                }
              />
            </td>
            <td>
              <StateEnd shop={shop} />
            </td>
            <td>
              <FormattedDate value={shop.createdAt} dateStyle="medium" />
            </td>
            <td className={styles.outlets}>
              <FormattedNumber value={shop.activeOutletCount} />
            </td>
            <td>
              <ArrowRightIcon aria-hidden className={styles.arrowIcon} />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function StateEnd({
  shop: { subscriptionStatus: status, suspendedAt },
}: {
  shop: PlatformTenant;
}) {
  const suspended = suspendedAt !== null && (
    <FormattedMessage
      {...suspendedMessage}
      values={{ date: new Date(suspendedAt) }}
    />
  );
  // What ended has no end, so the start of that state takes its place.
  if (status.stateEndsAt === null) {
    return (
      <TwoLines
        detail={
          suspended || (
            <FormattedMessage
              {...stoppedMessage}
              values={{ date: new Date(status.changedAt) }}
            />
          )
        }
      >
        —
      </TwoLines>
    );
  }
  const lastDay = lastMoment(status.stateEndsAt);
  return (
    <TwoLines detail={suspended || <DaysLeft date={lastDay} />}>
      <FormattedDate value={lastDay} dateStyle="medium" />
    </TwoLines>
  );
}
