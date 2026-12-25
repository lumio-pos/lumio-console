import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { LoadedContent } from "../../components/loaded-content.tsx";
import {
  Detail,
  DetailList,
} from "../../components/ui/detail-list/detail-list.tsx";
import { Drawer } from "../../components/ui/drawer/drawer.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import {
  getPlatformSupportFailedOperation,
  useGetPlatformSupportFailedOperation,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformFailedOperation,
  PlatformFailedOperationDetail,
} from "../../lib/api/generated/model/index.valibot.ts";
import { formatRupiah } from "../../lib/rupiah.ts";
import { formatMoment } from "./moment.ts";
import { describeProblemField } from "./problem-field.ts";
import { readOnce, useReadUnderAccess } from "./read-under-access.ts";
import { StaffPin } from "./staff-pin.tsx";
import { describeTender } from "./tenders.ts";

const messages = defineMessages({
  failed: {
    id: "support.failure.failed",
    defaultMessage: "Isi operasi ini belum bisa dibuka",
  },
  saleMissing: {
    id: "support.failure.saleMissing",
    defaultMessage: "Penjualan ini belum masuk laporan",
  },
  tellTotal: {
    id: "support.failure.tellTotal",
    defaultMessage: "Beri tahu toko total dan pembayarannya.",
  },
  operationMissing: {
    id: "support.failure.operationMissing",
    defaultMessage: "Operasi ini belum masuk laporan",
  },
  tellShop: {
    id: "support.failure.tellShop",
    defaultMessage: "Beri tahu toko, karena laporannya belum lengkap.",
  },
  otherVersion: {
    id: "support.failure.otherVersion",
    defaultMessage: "Server sudah punya versi lain",
  },
  compare: {
    id: "support.failure.compare",
    defaultMessage:
      "Bandingkan dulu dengan laporan toko, supaya tidak dicatat dua kali.",
  },
  type: { id: "support.failure.type", defaultMessage: "Jenis" },
  total: { id: "support.failure.total", defaultMessage: "Total" },
  payment: { id: "support.failure.payment", defaultMessage: "Pembayaran" },
  staff: { id: "support.failure.staff", defaultMessage: "Kasir" },
  problem: { id: "support.failure.problem", defaultMessage: "Yang salah" },
  unreadable: {
    id: "support.failure.unreadable",
    defaultMessage: "Tidak terbaca",
  },
});
const typeMessages = defineMessages({
  "sale.create": {
    id: "support.failure.type.sale",
    defaultMessage: "Penjualan",
  },
  "refund.create": {
    id: "support.failure.type.refund",
    defaultMessage: "Refund",
  },
  "shift.open": {
    id: "support.failure.type.shiftOpen",
    defaultMessage: "Buka shift",
  },
  "shift.close": {
    id: "support.failure.type.shiftClose",
    defaultMessage: "Tutup shift",
  },
  "cash_movement.create": {
    id: "support.failure.type.cashMovement",
    defaultMessage: "Kas masuk atau keluar",
  },
  "staff_lock.report": {
    id: "support.failure.type.staffLock",
    defaultMessage: "Laporan kasir terkunci",
  },
});

type FailedOperationDrawerProps = {
  tenantId: string;
  /** The card that was pressed. */
  operation: PlatformFailedOperation;
  onClose: () => void;
};

export function FailedOperationDrawer({
  tenantId,
  operation,
  onClose,
}: FailedOperationDrawerProps) {
  const intl = useIntl();
  const readUnderAccess = useReadUnderAccess(tenantId);
  const { id, errorCode, failedAt, outletName, deviceName } = operation;
  const query = useGetPlatformSupportFailedOperation(tenantId, id, {
    query: {
      ...readOnce,
      queryFn: ({ signal }) =>
        readUnderAccess(() =>
          getPlatformSupportFailedOperation(tenantId, id, { signal }),
        ),
    },
  });
  return (
    <Drawer
      title={errorCode}
      description={[formatMoment(intl, failedAt), outletName, deviceName].join(
        " · ",
      )}
      onClose={onClose}
    >
      <LoadedContent
        query={query}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<Spinner />}
      >
        {({ result }) => <OperationDetails operation={result} />}
      </LoadedContent>
    </Drawer>
  );
}

function noticeOf(operation: PlatformFailedOperationDetail) {
  const { errorCode, type, totalAmount, tenders } = operation;
  // The server holds this id already, with other content.
  if (errorCode === "E-200004") {
    return { title: messages.otherVersion, text: messages.compare };
  }
  if (type !== "sale.create") {
    return { title: messages.operationMissing, text: messages.tellShop };
  }
  return {
    title: messages.saleMissing,
    text:
      totalAmount !== null && tenders.length > 0
        ? messages.tellTotal
        : messages.tellShop,
  };
}

type OperationDetailsProps = { operation: PlatformFailedOperationDetail };

/** What the server could read. A line for a part that it could not is left out. */
function OperationDetails({ operation }: OperationDetailsProps) {
  const intl = useIntl();
  const { type, totalAmount, tenders, staffName, problemField } = operation;
  const notice = noticeOf(operation);
  return (
    <>
      <StatusBanner
        tone="warning"
        title={intl.formatMessage(notice.title)}
        isAlert={false}
      >
        <FormattedMessage {...notice.text} />
      </StatusBanner>
      <DetailList>
        <Detail name={intl.formatMessage(messages.type)}>
          {type === null ? (
            <FormattedMessage {...messages.unreadable} />
          ) : Object.hasOwn(typeMessages, type) ? (
            <FormattedMessage
              {...typeMessages[type as keyof typeof typeMessages]}
            />
          ) : (
            type
          )}
        </Detail>
        {totalAmount !== null && (
          <Detail name={intl.formatMessage(messages.total)}>
            {formatRupiah(totalAmount)}
          </Detail>
        )}
        {tenders.length > 0 && (
          <Detail name={intl.formatMessage(messages.payment)}>
            {tenders.map((tender) => (
              <div key={tender.id}>{describeTender(intl, tender)}</div>
            ))}
          </Detail>
        )}
        {staffName !== null && (
          <Detail name={intl.formatMessage(messages.staff)}>{staffName}</Detail>
        )}
        <StaffPin />
        {problemField !== null && (
          <Detail name={intl.formatMessage(messages.problem)}>
            {describeProblemField(intl, problemField)}
          </Detail>
        )}
      </DetailList>
    </>
  );
}
