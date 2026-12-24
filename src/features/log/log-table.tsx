import { GearIcon, MonitorIcon } from "@phosphor-icons/react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { initials } from "../../components/layout/sidebar.tsx";
import type { LoadMoreProps } from "../../components/ui/table/load-more.tsx";
import { Table } from "../../components/ui/table/table.tsx";
import { TwoLines } from "../../components/ui/table/two-lines.tsx";
import type { PlatformAuditEntry } from "../../lib/api/generated/model/index.valibot.ts";
import { daysUntil } from "../../lib/wib.ts";
import { describeEntry } from "./describe-entry.ts";
import styles from "./log-table.module.css";

const messages = defineMessages({
  caption: { id: "log.table.caption", defaultMessage: "Riwayat aktivitas" },
  at: { id: "log.table.at", defaultMessage: "Waktu" },
  actor: { id: "log.table.actor", defaultMessage: "Staf" },
  action: { id: "log.table.action", defaultMessage: "Kegiatan" },
  shop: { id: "log.table.shop", defaultMessage: "Toko" },
});
const todayMessage = defineMessage<{ time: string }>({
  id: "log.table.today",
  defaultMessage: "Hari ini, {time}",
});
const serverMessage = defineMessage({
  id: "log.table.server",
  defaultMessage: "Lewat server",
});
const systemMessage = defineMessage({
  id: "log.table.system",
  defaultMessage: "Sistem",
});
const unnamedShopMessage = defineMessage({
  id: "log.table.unnamedShop",
  defaultMessage: "Nama tidak tercatat",
});

type LogTableProps = {
  /** Left out until the first answer. */
  entries?: PlatformAuditEntry[];
  isOutdated?: boolean;
  loadMore?: LoadMoreProps;
};

export function LogTable({ entries, isOutdated, loadMore }: LogTableProps) {
  const intl = useIntl();
  return (
    <Table
      caption={intl.formatMessage(messages.caption)}
      minWidth={920}
      isLoading={entries === undefined}
      isOutdated={isOutdated}
      loadMore={loadMore}
    >
      <thead>
        <tr>
          <th scope="col" className={styles.at}>
            <FormattedMessage {...messages.at} />
          </th>
          <th scope="col" className={styles.actor}>
            <FormattedMessage {...messages.actor} />
          </th>
          <th scope="col">
            <FormattedMessage {...messages.action} />
          </th>
          <th scope="col" className={styles.shop}>
            <FormattedMessage {...messages.shop} />
          </th>
        </tr>
      </thead>
      <tbody>
        {entries?.map((entry) => (
          <Row key={entry.id} entry={entry} />
        ))}
      </tbody>
    </Table>
  );
}

type LogEntryProps = { entry: PlatformAuditEntry };

function Row({ entry }: LogEntryProps) {
  const intl = useIntl();
  const at = new Date(entry.at);
  const time = intl.formatTime(at, { timeStyle: "short" });
  const { title, detail } = describeEntry(intl, entry);
  return (
    <tr>
      <td>
        {daysUntil(at) === 0
          ? intl.formatMessage(todayMessage, { time })
          : `${intl.formatDate(at, { dateStyle: "medium" })}, ${time}`}
      </td>
      <td className={styles.wrapped}>
        <Actor entry={entry} />
      </td>
      <th scope="row" className={styles.wrapped}>
        <TwoLines detail={detail}>{title}</TwoLines>
      </th>
      <td className={styles.wrapped}>
        <Shop entry={entry} />
      </td>
    </tr>
  );
}

/** The shop it was about, with the name of that time. */
function Shop({ entry: { tenantId, tenantName } }: LogEntryProps) {
  if (tenantName !== null) return tenantName;
  if (tenantId === null) return "—";
  // The id tells apart the shops whose name the log does not keep.
  return (
    <TwoLines detail={tenantId}>
      <FormattedMessage {...unnamedShopMessage} />
    </TwoLines>
  );
}

/** Who did it, with the name of that time. */
function Actor({ entry }: LogEntryProps) {
  // Without an account it was the server: its deletion job, or a command.
  const isAccount = entry.actorStaffId !== null;
  const isSystem = !isAccount && entry.action === "tenant.deleted";
  const Icon = isSystem ? GearIcon : MonitorIcon;
  return (
    <div className={styles.who}>
      <span
        aria-hidden
        className={`lumio-text-caption ${styles.avatar} ${isAccount ? "" : styles.machine}`}
      >
        {isAccount ? (
          initials(entry.actorName)
        ) : (
          <Icon className={styles.icon} />
        )}
      </span>
      <div className={styles.name}>
        {isSystem ? (
          <FormattedMessage {...systemMessage} />
        ) : isAccount ? (
          entry.actorName
        ) : (
          <TwoLines detail={<FormattedMessage {...serverMessage} />}>
            {entry.actorName}
          </TwoLines>
        )}
      </div>
    </div>
  );
}
