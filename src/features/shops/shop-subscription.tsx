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
import type { Subscription } from "../../lib/api/generated/model/index.valibot.ts";
import { daysUntil, lastDayOfPeriod, lastMoment } from "../../lib/wib.ts";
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

type ShopSubscriptionProps = { subscription: Subscription };

export function ShopSubscription({ subscription }: ShopSubscriptionProps) {
  const intl = useIntl();
  const {
    status,
    billingInterval,
    trialEndsAt,
    currentPeriodStart,
    billableOutlets,
    deletionScheduledAt,
  } = subscription;
  // What ended has no end, so the start of that state takes its place.
  const date =
    status.stateEndsAt === null
      ? new Date(status.changedAt)
      : lastMoment(status.stateEndsAt);
  // Paid during the trial, which the paid period follows.
  const isPaidAhead =
    currentPeriodStart !== null && daysUntil(new Date(currentPeriodStart)) > 0;
  return (
    <Section title={intl.formatMessage(messages.title)}>
      <div className={`lumio-text-body-m ${sectionStyles.lead}`}>
        <p>
          <FormattedMessage
            {...stateMessages[status.state]}
            values={{ date }}
          />
        </p>
        <p>
          {status.state === "read_only" ? (
            <FormattedMessage {...messages.readOnly} />
          ) : (
            <>
              <DaysLeft date={date} />.{" "}
              <NextStep subscription={subscription} stateEnd={date} />
            </>
          )}
        </p>
      </div>
      <DetailList>
        <Detail name={intl.formatMessage(messages.interval)}>
          <FormattedMessage
            {...intervalMessages[billingInterval ?? "notChosen"]}
          />
        </Detail>
        <Detail name={intl.formatMessage(messages.trial)}>
          <FormattedMessage
            {...trialEndMessage}
            values={{ date: lastMoment(trialEndsAt) }}
          />
        </Detail>
        <Detail
          name={intl.formatMessage(
            isPaidAhead ? messages.paidFrom : messages.paidSince,
          )}
        >
          {currentPeriodStart === null ? (
            <FormattedMessage {...messages.neverPaid} />
          ) : (
            <FormattedDate value={currentPeriodStart} dateStyle="medium" />
          )}
        </Detail>
        <Detail name={intl.formatMessage(messages.outlets)}>
          <FormattedMessage
            {...outletsMessage}
            values={{ count: billableOutlets }}
          />
        </Detail>
        {deletionScheduledAt !== null && (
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

type NextStepProps = ShopSubscriptionProps & { stateEnd: Date };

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
