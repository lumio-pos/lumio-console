import { type ReactNode, useId, useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { CopyButton } from "../../components/copy-button.tsx";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { Badge } from "../../components/ui/badge/badge.tsx";
import { ButtonLink } from "../../components/ui/button/button-link.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import {
  useGetPlatformSupportAccess,
  useGetPlatformTenant,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformSupportAccess } from "../../lib/api/generated/model/index.valibot.ts";
import { AskAccessDialog } from "./ask-access-dialog.tsx";
import { formatMoment, inSentence } from "./moment.ts";
import styles from "./support-access-card.module.css";
import { formatTimeLeft, useMinutesLeft } from "./time-left.ts";

const messages = defineMessages({
  title: { id: "support.access.title", defaultMessage: "Data penjualan" },
  closed: {
    id: "support.access.closed",
    defaultMessage:
      "Tertutup. Pemilik toko yang menentukan kapan kamu boleh melihatnya.",
  },
  ask: { id: "support.access.ask", defaultMessage: "Minta akses" },
  waiting: {
    id: "support.access.waiting",
    defaultMessage: "Menunggu jawaban toko",
  },
  copyEmail: {
    id: "support.access.copyEmail",
    defaultMessage: "Salin email pemilik",
  },
  refused: { id: "support.access.refused", defaultMessage: "Ditolak" },
  askAgain: { id: "support.access.askAgain", defaultMessage: "Minta lagi" },
  running: { id: "support.access.running", defaultMessage: "Akses berjalan" },
  open: { id: "support.access.open", defaultMessage: "Buka penjualan" },
  retry: { id: "support.access.retry", defaultMessage: "Coba lagi" },
});
const waitingMessage = defineMessage<{ time: string }>({
  id: "support.access.waiting.text",
  defaultMessage: "Diminta {time}. Pemilik toko melihatnya di back office.",
});
const refusedMessage = defineMessage<{ time: string }>({
  id: "support.access.refused.text",
  defaultMessage:
    "Ditolak {time}. Hubungi pemiliknya dulu sebelum meminta lagi.",
});
const runningMessage = defineMessage<{ time: string }>({
  id: "support.access.running.text",
  defaultMessage:
    "Sisa {time}. Hanya baca, dan toko melihat apa yang kamu buka.",
});

/**
 * Whether the signed-in person may read the sales of the shop, for a role with
 * `support-access.request`. Nobody reads them without the consent of the shop.
 */
export function SupportAccessCard({ tenantId }: { tenantId: string }) {
  const titleId = useId();
  const [isAsking, setIsAsking] = useState(false);
  const { data, error, isFetching, refetch } =
    useGetPlatformSupportAccess(tenantId);
  // The page of the shop has read it already.
  const shop = useGetPlatformTenant(tenantId, {
    query: { refetchOnMount: false },
  }).data?.result;

  return (
    <section aria-labelledby={titleId} className={styles.card}>
      <h2 id={titleId} className={`lumio-text-title-m ${styles.title}`}>
        <FormattedMessage {...messages.title} />
      </h2>
      {error && (
        <>
          <FailureBanner error={error} />
          <Button
            variant="secondary"
            size="small"
            isPending={isFetching}
            onPress={() => void refetch()}
          >
            <FormattedMessage {...messages.retry} />
          </Button>
        </>
      )}
      {data ? (
        <AccessState
          tenantId={tenantId}
          access={data.result}
          ownerEmails={shop?.owners.map(({ email }) => email) ?? []}
          onAsk={() => setIsAsking(true)}
        />
      ) : (
        !error && <Spinner />
      )}
      {isAsking && shop && (
        <AskAccessDialog
          tenantId={tenantId}
          shopName={shop.name}
          onClose={() => setIsAsking(false)}
        />
      )}
    </section>
  );
}

type AccessStateProps = {
  tenantId: string;
  access: PlatformSupportAccess | null;
  ownerEmails: string[];
  onAsk: () => void;
};

function AccessState({
  tenantId,
  access,
  ownerEmails,
  onAsk,
}: AccessStateProps) {
  const intl = useIntl();
  if (access?.state === "waiting") {
    return (
      <>
        <Badge tone="neutral">
          <FormattedMessage {...messages.waiting} />
        </Badge>
        <Text>
          <FormattedMessage
            {...waitingMessage}
            values={{
              time: inSentence(formatMoment(intl, access.requestedAt)),
            }}
          />
        </Text>
        {ownerEmails.length > 0 && (
          // Any of the owners can answer, so all of them go into one mail.
          <CopyButton text={ownerEmails.join(", ")}>
            <FormattedMessage {...messages.copyEmail} />
          </CopyButton>
        )}
      </>
    );
  }
  if (access?.state === "refused") {
    return (
      <>
        <Badge tone="error">
          <FormattedMessage {...messages.refused} />
        </Badge>
        <Text>
          <FormattedMessage
            {...refusedMessage}
            values={{
              time: inSentence(
                formatMoment(intl, access.answeredAt ?? access.requestedAt),
              ),
            }}
          />
        </Text>
        <Button variant="secondary" size="small" onPress={onAsk}>
          <FormattedMessage {...messages.askAgain} />
        </Button>
      </>
    );
  }
  if (access?.state === "running" && access.expiresAt !== null) {
    return <RunningAccess tenantId={tenantId} expiresAt={access.expiresAt} />;
  }
  // Never asked, or an access that is over.
  return (
    <>
      <Text>
        <FormattedMessage {...messages.closed} />
      </Text>
      <Button isFullWidth onPress={onAsk}>
        <FormattedMessage {...messages.ask} />
      </Button>
    </>
  );
}

type RunningAccessProps = { tenantId: string; expiresAt: string };

function RunningAccess({ tenantId, expiresAt }: RunningAccessProps) {
  const intl = useIntl();
  const minutesLeft = useMinutesLeft(tenantId, expiresAt);
  return (
    <>
      <Badge tone="success">
        <FormattedMessage {...messages.running} />
      </Badge>
      <Text>
        <FormattedMessage
          {...runningMessage}
          values={{ time: formatTimeLeft(intl, minutesLeft) }}
        />
      </Text>
      <ButtonLink to="/shops/$tenantId/sales" params={{ tenantId }} isFullWidth>
        <FormattedMessage {...messages.open} />
      </ButtonLink>
    </>
  );
}

function Text({ children }: { children: ReactNode }) {
  return <p className={`lumio-text-body-m ${styles.text}`}>{children}</p>;
}
