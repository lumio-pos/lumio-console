import type { ReactNode } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedDate,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { Avatar } from "../../components/ui/avatar/avatar.tsx";
import { Badge } from "../../components/ui/badge/badge.tsx";
import type { PaginationProps } from "../../components/ui/table/pagination.tsx";
import { Table } from "../../components/ui/table/table.tsx";
import { TwoLines } from "../../components/ui/table/two-lines.tsx";
import type { PlatformStaff } from "../../lib/api/generated/model/index.valibot.ts";
import { daysUntil } from "../../lib/wib.ts";
import { accessOf } from "./person.ts";
import styles from "./staff-table.module.css";

const messages = defineMessages({
  caption: { id: "staff.table.caption", defaultMessage: "Staf" },
  name: { id: "staff.table.name", defaultMessage: "Nama" },
  role: { id: "staff.table.role", defaultMessage: "Peran" },
  access: { id: "staff.table.access", defaultMessage: "Akses" },
  link: { id: "staff.table.link", defaultMessage: "Link aktivasi" },
  createdAt: { id: "staff.table.createdAt", defaultMessage: "Ditambahkan" },
});
const accessMessages = defineMessages({
  active: { id: "staff.access.active", defaultMessage: "Aktif" },
  waiting: { id: "staff.access.waiting", defaultMessage: "Menunggu aktivasi" },
  expired: { id: "staff.access.expired", defaultMessage: "Link kedaluwarsa" },
});
const accessTones = {
  active: "success",
  waiting: "neutral",
  expired: "warning",
} as const;
const ownEmailMessage = defineMessage<{ email: string }>({
  id: "staff.table.ownEmail",
  defaultMessage: "{email} · kamu",
});
const linkMessages = defineMessages<{
  ahead: { date: string };
  past: { date: string };
}>({
  ahead: { id: "staff.table.link.ahead", defaultMessage: "Sampai {date}" },
  past: { id: "staff.table.link.past", defaultMessage: "Berakhir {date}" },
});
const distanceMessage = defineMessage<{
  amount: number;
  unit: "minute" | "hour" | "day";
  direction: "ahead" | "past";
}>({
  id: "staff.table.link.distance",
  defaultMessage:
    "{amount, number} {unit, select, minute {menit} hour {jam} other {hari}} {direction, select, ahead {lagi} other {lalu}}",
});

type StaffTableProps = {
  /** Left out until the first answer. */
  staff?: PlatformStaff[];
  /** Of the person who looks at the page. */
  ownId?: string;
  isOutdated?: boolean;
  pagination?: PaginationProps;
  renderMenu?: (person: PlatformStaff) => ReactNode;
};

export function StaffTable({
  staff,
  ownId,
  isOutdated,
  pagination,
  renderMenu,
}: StaffTableProps) {
  const intl = useIntl();
  return (
    <Table
      caption={intl.formatMessage(messages.caption)}
      minWidth={992}
      isLoading={staff === undefined}
      isOutdated={isOutdated}
      pagination={pagination}
    >
      <thead>
        <tr>
          <th scope="col">
            <FormattedMessage {...messages.name} />
          </th>
          <th scope="col" className={styles.role}>
            <FormattedMessage {...messages.role} />
          </th>
          <th scope="col" className={styles.access}>
            <FormattedMessage {...messages.access} />
          </th>
          <th scope="col" className={styles.link}>
            <FormattedMessage {...messages.link} />
          </th>
          <th scope="col" className={styles.createdAt}>
            <FormattedMessage {...messages.createdAt} />
          </th>
          <td className={styles.menu} />
        </tr>
      </thead>
      <tbody>
        {staff?.map((person) => (
          <tr key={person.id}>
            <th scope="row">
              <div className={styles.person}>
                <Avatar name={person.name} />
                <div className={styles.name}>
                  <TwoLines
                    detail={
                      person.id === ownId ? (
                        <FormattedMessage
                          {...ownEmailMessage}
                          values={{ email: person.email }}
                        />
                      ) : (
                        person.email
                      )
                    }
                  >
                    {person.name}
                  </TwoLines>
                </div>
              </div>
            </th>
            <td>{person.role.name}</td>
            <td>
              <AccessBadge person={person} />
            </td>
            <td>
              <LinkEnd person={person} />
            </td>
            <td>
              <FormattedDate value={person.createdAt} dateStyle="medium" />
            </td>
            <td>{renderMenu?.(person)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function AccessBadge({ person }: { person: PlatformStaff }) {
  const access = accessOf(person);
  return (
    <Badge tone={accessTones[access]}>
      <FormattedMessage {...accessMessages[access]} />
    </Badge>
  );
}

function LinkEnd({ person }: { person: PlatformStaff }) {
  const intl = useIntl();
  if (!person.setupLinkExpiresAt) return "—";
  const end = new Date(person.setupLinkExpiresAt);
  const direction = accessOf(person) === "waiting" ? "ahead" : "past";
  return (
    <TwoLines
      detail={
        <FormattedMessage
          {...distanceMessage}
          values={{ ...distanceTo(end), direction }}
        />
      }
    >
      <FormattedMessage
        {...linkMessages[direction]}
        values={{
          date: intl.formatDate(end, {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }),
        }}
      />
    </TwoLines>
  );
}

/** How far an instant is from now, in the largest unit that fits. */
function distanceTo(instant: Date) {
  const minutes = Math.floor(Math.abs(instant.getTime() - Date.now()) / 60_000);
  // The last minute of a link is still one.
  if (minutes < 60) {
    return { amount: Math.max(minutes, 1), unit: "minute" as const };
  }
  if (minutes < 24 * 60) {
    return { amount: Math.floor(minutes / 60), unit: "hour" as const };
  }
  return { amount: Math.abs(daysUntil(instant)), unit: "day" as const };
}
