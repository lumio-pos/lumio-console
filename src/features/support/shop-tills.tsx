import { ArrowRightIcon, DeviceTabletIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { VisuallyHidden } from "react-aria-components";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import emptyTablets from "../../assets/empty-tablets.svg";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { Table } from "../../components/ui/table/table.tsx";
import { TwoLines } from "../../components/ui/table/two-lines.tsx";
import {
  useGetPlatformTenant,
  useListPlatformTills,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformTill } from "../../lib/api/generated/model/index.valibot.ts";
import { daysUntil } from "../../lib/wib.ts";
import { formatDay, formatMoment } from "./moment.ts";
import { RowButton } from "./row-button.tsx";
import styles from "./shop-tills.module.css";
import { TillDrawer } from "./till-drawer.tsx";
import { isLocked, TillStatus } from "./till-status.tsx";

const messages = defineMessages({
  title: { id: "support.tills.title", defaultMessage: "Perangkat kasir" },
  failed: {
    id: "support.tills.failed",
    defaultMessage: "Perangkat toko ini belum bisa dibuka",
  },
  name: { id: "support.tills.name", defaultMessage: "Perangkat" },
  lastContact: {
    id: "support.tills.lastContact",
    defaultMessage: "Kontak terakhir",
  },
  status: { id: "support.tills.status", defaultMessage: "Status" },
  failures: { id: "support.tills.failures", defaultMessage: "Operasi gagal" },
  noneTitle: {
    id: "support.tills.none.title",
    defaultMessage: "Toko ini belum menghubungkan perangkat",
  },
});
const lockMessages = defineMessages<{
  ahead: { date: string };
  since: { date: string };
}>({
  ahead: { id: "support.tills.locks", defaultMessage: "Terkunci {date}" },
  since: {
    id: "support.tills.lockedSince",
    defaultMessage: "Terkunci sejak {date}",
  },
});
const noneMessage = defineMessage<{ days: number }>({
  id: "support.tills.none",
  defaultMessage:
    "{days, plural, =0 {Toko ini baru mendaftar hari ini.} other {Sudah # hari sejak mendaftar. Pemiliknya mungkin butuh bantuan memasang kasir.}}",
});

type ShopTillsProps = {
  tenantId: string;
  /** Whether the role may ask the shop for support access. */
  canAsk: boolean;
};

/** The health of the tills of a shop, for a role with `tills.view`. */
export function ShopTills({ tenantId, canAsk }: ShopTillsProps) {
  const intl = useIntl();
  const titleId = useId();
  const tills = useListPlatformTills(tenantId);
  const [opened, setOpened] = useState<PlatformTill | null>(null);

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <h2 id={titleId} className={`lumio-text-title-m ${styles.title}`}>
        <FormattedMessage {...messages.title} />
      </h2>
      <LoadedContent
        query={tills}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<TillsTable onOpen={setOpened} />}
      >
        {({ result }) =>
          result.length > 0 ? (
            <TillsTable tills={result} onOpen={setOpened} />
          ) : (
            <NoTills tenantId={tenantId} />
          )
        }
      </LoadedContent>
      {opened && (
        <TillDrawer
          tenantId={tenantId}
          till={opened}
          canAsk={canAsk}
          onClose={() => setOpened(null)}
        />
      )}
    </section>
  );
}

type TillsTableProps = {
  /** Left out until the first answer. */
  tills?: PlatformTill[];
  onOpen: (till: PlatformTill) => void;
};

function TillsTable({ tills, onOpen }: TillsTableProps) {
  const intl = useIntl();
  return (
    <Table
      caption={intl.formatMessage(messages.title)}
      minWidth={736}
      isLoading={tills === undefined}
    >
      <thead>
        <tr>
          <th scope="col">
            <FormattedMessage {...messages.name} />
          </th>
          <th scope="col" className={styles.lastContact}>
            <FormattedMessage {...messages.lastContact} />
          </th>
          <th scope="col" className={styles.status}>
            <FormattedMessage {...messages.status} />
          </th>
          <th scope="col" className={styles.failures}>
            <FormattedMessage {...messages.failures} />
          </th>
          <td className={styles.arrow} />
        </tr>
      </thead>
      <tbody>
        {tills?.map((till) => (
          <tr key={till.id}>
            <th scope="row">
              <div className={styles.till}>
                <span aria-hidden className={styles.tile}>
                  <DeviceTabletIcon className={styles.icon} />
                </span>
                <div className={styles.name}>
                  <TwoLines detail={till.outletName}>
                    <RowButton onPress={() => onOpen(till)}>
                      {till.name}
                      {/* Every outlet can have a till with this name. */}
                      <VisuallyHidden> {till.outletName}</VisuallyHidden>
                    </RowButton>
                  </TwoLines>
                </div>
              </div>
            </th>
            <td>
              <TwoLines
                detail={
                  <FormattedMessage
                    {...lockMessages[isLocked(till) ? "since" : "ahead"]}
                    values={{ date: formatDay(intl, new Date(till.locksAt)) }}
                  />
                }
              >
                {formatMoment(intl, till.lastContactAt, { isShort: true })}
              </TwoLines>
            </td>
            <td>
              <TillStatus till={till} />
            </td>
            <td className={styles.failures}>
              {intl.formatNumber(till.failedOperationCount)}
            </td>
            <td className={styles.arrow}>
              <ArrowRightIcon aria-hidden className={styles.icon} />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function NoTills({ tenantId }: { tenantId: string }) {
  // The page of the shop has read it already.
  const { data } = useGetPlatformTenant(tenantId, {
    query: { refetchOnMount: false },
  });
  return (
    <div className={styles.none}>
      <img src={emptyTablets} alt="" width={112} height={112} />
      <div className={`lumio-text-body-m ${styles.noneText}`}>
        <p>
          <FormattedMessage {...messages.noneTitle} />
        </p>
        {data && (
          <p>
            <FormattedMessage
              {...noneMessage}
              values={{ days: -daysUntil(new Date(data.result.createdAt)) }}
            />
          </p>
        )}
      </div>
    </div>
  );
}
