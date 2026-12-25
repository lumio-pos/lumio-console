import type { ReactNode } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedDate,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { DaysLeft } from "../../components/days-left.tsx";
import {
  Detail,
  DetailList,
} from "../../components/ui/detail-list/detail-list.tsx";
import type {
  PlatformTenantDetail,
  Subscription,
} from "../../lib/api/generated/model/index.valibot.ts";
import { formatPeriod } from "../../lib/period.ts";
import { daysUntil, lastDayOfPeriod, lastMoment } from "../../lib/wib.ts";
import { describeExtension } from "./extension.ts";
import { Section } from "./section.tsx";
import sectionStyles from "./section.module.css";

/** An invoice is issued this many days before its period starts. */
const ISSUED_DAYS_BEFORE = 14;

type DateValues = { date: Date };

const messages = defineMessages({
  title: { id: "shops.subscription.title", defaultMessage: "Langganan" },
  interval: { id: "shops.subscription.interval", defaultMessage: "Cara bayar" },
  trial: { id: "shops.subscription.trial", defaultMessage: "Masa coba" },
  paidSince: {
    id: "shops.subscription.paidSince",
    defaultMessage: "Berbayar sejak",
  },
  paidFrom: {
    id: "shops.subscription.paidFrom",
    defaultMessage: "Berbayar mulai",
  },
  lastPaid: {
    id: "shops.subscription.lastPaid",
    defaultMessage: "Terakhir berbayar",
  },
  neverPaid: {
    id: "shops.subscription.neverPaid",
    defaultMessage: "Belum pernah bayar",
  },
  outlets: {
    id: "shops.subscription.outlets",
    defaultMessage: "Outlet ditagih",
  },
  deletion: {
    id: "shops.subscription.deletion",
    defaultMessage: "Data dihapus",
  },
  extended: {
    id: "shops.subscription.extended",
    defaultMessage: "Diperpanjang",
  },
  suspended: {
    id: "shops.subscription.suspended",
    defaultMessage: "Tidak ada tagihan baru selama toko dibekukan.",
  },
  issued: {
    id: "shops.subscription.issued",
    defaultMessage: "Tagihan berikutnya sudah terbit.",
  },
  grace: {
    id: "shops.subscription.grace",
    defaultMessage:
      "Setelah itu kasir tidak bisa jualan sampai tagihan dibayar.",
  },
  readOnly: {
    id: "shops.subscription.readOnly",
    defaultMessage:
      "Kasir tidak bisa jualan. Laporan dan ekspor tetap bisa dibuka pemiliknya.",
  },
  unknownState: {
    id: "shops.subscription.state.unknown",
    defaultMessage: "Status tidak dikenal",
  },
  selling: {
    id: "shops.subscription.selling",
    defaultMessage: "Kasir bisa jualan.",
  },
  notSelling: {
    id: "shops.subscription.notSelling",
    defaultMessage: "Kasir tidak bisa jualan.",
  },
});
const intervalMessages = defineMessages({
  monthly: {
    id: "shops.subscription.interval.monthly",
    defaultMessage: "Bulanan",
  },
  yearly: {
    id: "shops.subscription.interval.yearly",
    defaultMessage: "Tahunan",
  },
  notChosen: {
    id: "shops.subscription.interval.notChosen",
    defaultMessage: "Belum dipilih, ditagih bulanan",
  },
  unknown: {
    id: "shops.subscription.interval.unknown",
    defaultMessage: "Tidak dikenal",
  },
});
const stateMessages = defineMessages<{
  trial: DateValues;
  active: DateValues;
  grace: DateValues;
  read_only: DateValues;
}>({
  trial: {
    id: "shops.subscription.state.trial",
    defaultMessage: "Masa coba sampai {date, date, medium}",
  },
  active: {
    id: "shops.subscription.state.active",
    defaultMessage: "Aktif sampai {date, date, medium}",
  },
  grace: {
    id: "shops.subscription.state.grace",
    defaultMessage: "Masa tenggang sampai {date, date, medium}",
  },
  read_only: {
    id: "shops.subscription.state.readOnly",
    defaultMessage: "Tidak aktif sejak {date, date, medium}",
  },
});
/** The dates of a suspended shop run on. */
const suspendedStateMessages = defineMessages<{
  trial: DateValues;
  active: DateValues;
  grace: DateValues;
}>({
  trial: {
    id: "shops.subscription.suspended.trial",
    defaultMessage: "Masa coba tetap berjalan sampai {date, date, medium}",
  },
  active: {
    id: "shops.subscription.suspended.active",
    defaultMessage: "Masa aktif tetap berjalan sampai {date, date, medium}",
  },
  grace: {
    id: "shops.subscription.suspended.grace",
    defaultMessage: "Masa tenggang tetap berjalan sampai {date, date, medium}",
  },
});
const paidMessage = defineMessage<DateValues>({
  id: "shops.subscription.paid",
  defaultMessage: "Sudah dibayar sampai {date, date, medium}.",
});
const trialEndMessage = defineMessage<DateValues>({
  id: "shops.subscription.trialEnd",
  defaultMessage: "Selesai {date, date, medium}",
});
const outletsMessage = defineMessage<{ count: number }>({
  id: "shops.subscription.activeOutlets",
  defaultMessage: "{count, number} outlet aktif",
});
const deletionMessage = defineMessage<DateValues>({
  id: "shops.subscription.deletionDate",
  defaultMessage: "{date, date, medium}, kalau tetap tidak dibayar",
});

type ShopSubscriptionProps = {
  shop: PlatformTenantDetail;
  /** The button that extends it. */
  action?: ReactNode;
};

export function ShopSubscription({
  shop: { subscription, lastExtension, suspension },
  action,
}: ShopSubscriptionProps) {
  const intl = useIntl();
  const {
    status,
    billingInterval,
    trialEndsAt,
    billableOutlets,
    deletionScheduledAt,
  } = subscription;
  const interval = billingInterval ?? "notChosen";
  return (
    <Section title={intl.formatMessage(messages.title)} action={action}>
      <div className={`lumio-text-body-m ${sectionStyles.lead}`}>
        {/* A newer API can have more states and intervals. */}
        {status.state in stateMessages ? (
          <State
            subscription={subscription}
            isSuspended={suspension !== null}
          />
        ) : (
          <UnknownState sellingAllowed={status.sellingAllowed} />
        )}
      </div>
      <DetailList>
        <Detail name={intl.formatMessage(messages.interval)}>
          <FormattedMessage
            {...intervalMessages[
              interval in intervalMessages ? interval : "unknown"
            ]}
          />
        </Detail>
        <Detail name={intl.formatMessage(messages.trial)}>
          <FormattedMessage
            {...trialEndMessage}
            values={{ date: lastMoment(trialEndsAt) }}
          />
        </Detail>
        <PaidRun subscription={subscription} />
        <Detail name={intl.formatMessage(messages.outlets)}>
          <FormattedMessage
            {...outletsMessage}
            values={{ count: billableOutlets }}
          />
        </Detail>
        {lastExtension && (
          <Detail name={intl.formatMessage(messages.extended)}>
            {describeExtension(intl, lastExtension)}
          </Detail>
        )}
        {deletionScheduledAt !== null && suspension === null && (
          <Detail name={intl.formatMessage(messages.deletion)}>
            <FormattedMessage
              {...deletionMessage}
              values={{ date: new Date(deletionScheduledAt) }}
            />
          </Detail>
        )}
      </DetailList>
    </Section>
  );
}

type SubscriptionProps = { subscription: Subscription };

function State({
  subscription,
  isSuspended,
}: SubscriptionProps & { isSuspended: boolean }) {
  const { state, stateEndsAt, changedAt } = subscription.status;
  // What ended has no end, so the start of that state takes its place.
  const date =
    stateEndsAt === null ? new Date(changedAt) : lastMoment(stateEndsAt);
  return (
    <>
      <p>
        <FormattedMessage
          {...(isSuspended && state !== "read_only"
            ? suspendedStateMessages[state]
            : stateMessages[state])}
          values={{ date }}
        />
      </p>
      <p>
        {isSuspended ? (
          <FormattedMessage {...messages.suspended} />
        ) : state === "read_only" ? (
          <FormattedMessage {...messages.readOnly} />
        ) : (
          <>
            <DaysLeft date={date} />.{" "}
            <NextStep subscription={subscription} stateEnd={date} />
          </>
        )}
      </p>
    </>
  );
}

function UnknownState({ sellingAllowed }: { sellingAllowed: boolean }) {
  return (
    <>
      <p>
        <FormattedMessage {...messages.unknownState} />
      </p>
      <p>
        <FormattedMessage
          {...(sellingAllowed ? messages.selling : messages.notSelling)}
        />
      </p>
    </>
  );
}

/** The time that the shop has paid for without a gap. */
function PaidRun({ subscription }: SubscriptionProps) {
  const intl = useIntl();
  const {
    status: { state },
    currentPeriodStart,
    currentPeriodEnd,
  } = subscription;
  if (currentPeriodStart === null || currentPeriodEnd === null) {
    return (
      <Detail name={intl.formatMessage(messages.paidSince)}>
        <FormattedMessage {...messages.neverPaid} />
      </Detail>
    );
  }
  // The API keeps the dates of a run that is over.
  if (Date.parse(currentPeriodEnd) <= Date.now()) {
    return (
      <Detail name={intl.formatMessage(messages.lastPaid)}>
        {formatPeriod(intl, currentPeriodStart, currentPeriodEnd)}
      </Detail>
    );
  }
  return (
    <Detail
      name={intl.formatMessage(
        // Paid during the trial, which the paid period follows.
        state === "trial" ? messages.paidFrom : messages.paidSince,
      )}
    >
      <FormattedDate value={currentPeriodStart} dateStyle="medium" />
    </Detail>
  );
}

type NextStepProps = SubscriptionProps & { stateEnd: Date };

/** What comes when the state ends, as a sentence after the days until then. */
function NextStep({ subscription, stateEnd }: NextStepProps) {
  const { status, currentPeriodEnd, billableOutlets } = subscription;
  if (status.state === "grace") {
    return <FormattedMessage {...messages.grace} />;
  }
  // A payment does not end the trial. The paid period follows it.
  if (status.state === "trial" && currentPeriodEnd !== null) {
    return (
      <FormattedMessage
        {...paidMessage}
        values={{ date: lastDayOfPeriod(currentPeriodEnd) }}
      />
    );
  }
  // A shop without an outlet gets no invoice.
  if (billableOutlets === 0 || daysUntil(stateEnd) >= ISSUED_DAYS_BEFORE) {
    return null;
  }
  return <FormattedMessage {...messages.issued} />;
}
