import { useState } from "react";
import { VisuallyHidden } from "react-aria-components";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import emptyCustomers from "../../assets/empty-customers.svg";
import { StateCard } from "../../components/layout/state-card.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import {
  getListPlatformSupportFailedOperationsQueryKey,
  listPlatformSupportFailedOperations,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformFailedOperation } from "../../lib/api/generated/model/index.valibot.ts";
import { PAGE_SIZE } from "../../lib/paged-list.ts";
import { FailedOperationDrawer } from "./failed-operation-drawer.tsx";
import { FailedOperations } from "./failed-operations.tsx";
import { formatMoment } from "./moment.ts";
import { useReadUnderAccess } from "./read-under-access.ts";
import { useCursorList } from "./use-cursor-list.ts";

const messages = defineMessages({
  failed: {
    id: "support.failures.failed",
    defaultMessage: "Operasi gagal belum bisa dibuka",
  },
  open: { id: "support.failures.open", defaultMessage: "Lihat isi" },
  emptyTitle: {
    id: "support.failures.empty.title",
    defaultMessage: "Tidak ada operasi gagal",
  },
  empty: {
    id: "support.failures.empty",
    defaultMessage: "Semua yang dikirim kasir di sini diterima server.",
  },
});

type SupportFailedOperationsProps = {
  tenantId: string;
  outletId: string | undefined;
};

export function SupportFailedOperations({
  tenantId,
  outletId,
}: SupportFailedOperationsProps) {
  const intl = useIntl();
  const readUnderAccess = useReadUnderAccess(tenantId);
  const [opened, setOpened] = useState<PlatformFailedOperation | null>(null);
  const { query, loadMore } = useCursorList(
    getListPlatformSupportFailedOperationsQueryKey(tenantId, { outletId }),
    (cursor, signal) =>
      readUnderAccess(() =>
        listPlatformSupportFailedOperations(
          tenantId,
          { outletId, cursor, limit: PAGE_SIZE },
          { signal },
        ),
      ),
  );

  return (
    <>
      <LoadedContent
        query={query}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<Spinner />}
      >
        {(operations) =>
          operations.length > 0 ? (
            <FailedOperations
              operations={operations}
              loadMore={loadMore}
              hasTill={outletId === undefined}
              renderAction={(operation) => (
                <Button
                  variant="secondary"
                  size="small"
                  onPress={() => setOpened(operation)}
                >
                  <FormattedMessage {...messages.open} />
                  <VisuallyHidden>
                    {" "}
                    {operation.errorCode},{" "}
                    {formatMoment(intl, operation.failedAt)}
                  </VisuallyHidden>
                </Button>
              )}
            />
          ) : (
            <StateCard
              illustration={emptyCustomers}
              title={intl.formatMessage(messages.emptyTitle)}
              headingLevel={2}
            >
              <FormattedMessage {...messages.empty} />
            </StateCard>
          )
        }
      </LoadedContent>
      {opened && (
        <FailedOperationDrawer
          tenantId={tenantId}
          operation={opened}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  );
}
