import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { DaysLeft } from "../../components/days-left.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { ButtonLink } from "../../components/ui/button/button-link.tsx";
import {
  Detail,
  DetailList,
} from "../../components/ui/detail-list/detail-list.tsx";
import { Drawer } from "../../components/ui/drawer/drawer.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import {
  getListPlatformTillFailedOperationsQueryKey,
  listPlatformTillFailedOperations,
  useGetPlatformSupportAccess,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformTill } from "../../lib/api/generated/model/index.valibot.ts";
import { PAGE_SIZE } from "../../lib/paged-list.ts";
import { daysUntil } from "../../lib/wib.ts";
import { FailedOperations } from "./failed-operations.tsx";
import { formatMoment } from "./moment.ts";
import { isLocked } from "./till-status.tsx";
import { useCursorList } from "./use-cursor-list.ts";

const messages = defineMessages({
  lastContact: {
    id: "support.tillDrawer.lastContact",
    defaultMessage: "Kontak terakhir",
  },
  locks: { id: "support.tillDrawer.locks", defaultMessage: "Terkunci" },
  closedTitle: {
    id: "support.tillDrawer.closed.title",
    defaultMessage: "Isi operasinya tertutup",
  },
  closed: {
    id: "support.tillDrawer.closed",
    defaultMessage: "Minta akses ke pemilik toko untuk melihatnya.",
  },
  closedForRole: {
    id: "support.tillDrawer.closedForRole",
    defaultMessage: "Peranmu tidak bisa meminta akses ke pemilik toko.",
  },
  open: {
    id: "support.tillDrawer.open",
    defaultMessage: "Buka operasi gagal",
  },
  failed: {
    id: "support.tillDrawer.failed",
    defaultMessage: "Operasi gagal belum bisa dibuka",
  },
});
const subtitleMessage = defineMessage<{ outlet: string; count: number }>({
  id: "support.tillDrawer.subtitle",
  defaultMessage:
    "{outlet} · {count, plural, =0 {Tidak ada operasi gagal} other {# operasi gagal}}",
});

type TillDrawerProps = {
  tenantId: string;
  till: PlatformTill;
  canAsk: boolean;
  onClose: () => void;
};

/** Codes and times only. The content needs the consent of the shop. */
export function TillDrawer({
  tenantId,
  till,
  canAsk,
  onClose,
}: TillDrawerProps) {
  const intl = useIntl();
  const access = useGetPlatformSupportAccess(tenantId, {
    query: { enabled: canAsk },
  });
  const isRunning = access.data?.result?.state === "running";
  // Not known until the answer is there.
  const isClosed = !canAsk || (access.data !== undefined && !isRunning);
  const locksAt = new Date(till.locksAt);
  return (
    <Drawer
      title={till.name}
      description={intl.formatMessage(subtitleMessage, {
        outlet: till.outletName,
        count: till.failedOperationCount,
      })}
      onClose={onClose}
    >
      <DetailList>
        <Detail name={intl.formatMessage(messages.lastContact)}>
          {formatMoment(intl, till.lastContactAt)}
        </Detail>
        <Detail name={intl.formatMessage(messages.locks)}>
          {formatMoment(intl, till.locksAt)}
          {!isLocked(till) && daysUntil(locksAt) > 0 && (
            <>
              , <DaysLeft date={locksAt} />
            </>
          )}
        </Detail>
      </DetailList>
      {till.failedOperationCount > 0 && (
        <>
          {isRunning && (
            <ButtonLink
              to="/shops/$tenantId/sales"
              params={{ tenantId }}
              // Without its outlet: the till can have moved there since.
              search={{ view: "failed" }}
              variant="secondary"
            >
              <FormattedMessage {...messages.open} />
            </ButtonLink>
          )}
          {isClosed && (
            <StatusBanner
              tone="neutral"
              title={intl.formatMessage(messages.closedTitle)}
              isAlert={false}
            >
              <FormattedMessage
                {...(canAsk ? messages.closed : messages.closedForRole)}
              />
            </StatusBanner>
          )}
          <TillFailures tenantId={tenantId} deviceId={till.id} />
        </>
      )}
    </Drawer>
  );
}

type TillFailuresProps = { tenantId: string; deviceId: string };

function TillFailures({ tenantId, deviceId }: TillFailuresProps) {
  const intl = useIntl();
  const { query, loadMore } = useCursorList(
    getListPlatformTillFailedOperationsQueryKey(tenantId, deviceId),
    (cursor, signal) =>
      listPlatformTillFailedOperations(
        tenantId,
        deviceId,
        { cursor, limit: PAGE_SIZE },
        { signal },
      ),
  );
  return (
    <LoadedContent
      query={query}
      failureTitle={intl.formatMessage(messages.failed)}
      pending={<Spinner />}
    >
      {(operations) => (
        <FailedOperations operations={operations} loadMore={loadMore} />
      )}
    </LoadedContent>
  );
}
