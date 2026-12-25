import type { ReactNode } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { Table } from "../../../components/ui/table/table.tsx";
import { TwoLines } from "../../../components/ui/table/two-lines.tsx";
import type {
  PlatformRole,
  PlatformStaff,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { capitalize, permissionNames } from "./permissions.ts";
import styles from "./roles-table.module.css";

const messages = defineMessages({
  caption: { id: "staff.role.table.caption", defaultMessage: "Peran" },
  name: { id: "staff.role.table.name", defaultMessage: "Peran" },
  permissions: {
    id: "staff.role.table.permissions",
    defaultMessage: "Izin tambahan",
  },
  people: { id: "staff.role.table.people", defaultMessage: "Dipakai" },
  owner: {
    id: "staff.role.table.owner",
    defaultMessage: "Peran bawaan, tidak bisa diubah",
  },
  ownerPermissions: {
    id: "staff.role.table.ownerPermissions",
    defaultMessage: "Semua izin, termasuk mengelola staf dan peran",
  },
  unused: { id: "staff.role.table.unused", defaultMessage: "Belum dipakai" },
});
const countMessage = defineMessage<{ count: number }>({
  id: "staff.role.table.count",
  defaultMessage: "{count, number} staf",
});

type RolesTableProps = {
  /** Left out until the first answer. */
  roles?: PlatformRole[];
  /** Who has the role. */
  peopleWith?: (role: PlatformRole) => PlatformStaff[];
  renderMenu?: (role: PlatformRole) => ReactNode;
};

export function RolesTable({
  roles,
  peopleWith = () => [],
  renderMenu,
}: RolesTableProps) {
  const intl = useIntl();

  function describePermissions(role: PlatformRole): string {
    if (role.isOwner) return intl.formatMessage(messages.ownerPermissions);
    const names = permissionNames(intl, role.permissions);
    if (names.length === 0) return "—";
    return capitalize(intl.formatList(names, { type: "unit" }));
  }

  return (
    <Table
      caption={intl.formatMessage(messages.caption)}
      minWidth={944}
      isLoading={roles === undefined}
    >
      <thead>
        <tr>
          <th scope="col" className={styles.name}>
            <FormattedMessage {...messages.name} />
          </th>
          <th scope="col" className={styles.permissions}>
            <FormattedMessage {...messages.permissions} />
          </th>
          <th scope="col">
            <FormattedMessage {...messages.people} />
          </th>
          <td className={styles.menu} />
        </tr>
      </thead>
      <tbody>
        {roles?.map((role) => {
          const people = peopleWith(role);
          return (
            <tr key={role.id}>
              <th scope="row">
                {role.isOwner ? (
                  <TwoLines detail={<FormattedMessage {...messages.owner} />}>
                    {role.name}
                  </TwoLines>
                ) : (
                  role.name
                )}
              </th>
              <td className={styles.wrapped}>{describePermissions(role)}</td>
              <td>
                {people.length > 0 ? (
                  <TwoLines
                    detail={intl.formatList(
                      people.map(({ name }) => name),
                      { type: "unit" },
                    )}
                  >
                    <FormattedMessage
                      {...countMessage}
                      values={{ count: people.length }}
                    />
                  </TwoLines>
                ) : (
                  <FormattedMessage {...messages.unused} />
                )}
              </td>
              <td>{!role.isOwner && renderMenu?.(role)}</td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
