import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { AuthLayout } from "../components/auth-layout.tsx";

const messages = defineMessages({
  documentTitle: {
    id: "auth.setup.startFailed.documentTitle",
    defaultMessage: "Aktifkan akun · Lumio Console",
  },
  title: {
    id: "auth.setup.startFailed.title",
    defaultMessage: "Link belum bisa dibuka",
  },
  intro: {
    id: "auth.setup.startFailed.intro",
    defaultMessage: "Kami belum bisa memuat data akunmu.",
  },
  retry: { id: "auth.setup.startFailed.retry", defaultMessage: "Coba lagi" },
});

type StartFailedProps = { error: Error; onRetry: () => void };

export function StartFailed({ error, onRetry }: StartFailedProps) {
  const intl = useIntl();
  const isWaiting = Boolean(useWaitMinutes(error));
  return (
    <AuthLayout>
      <title>{intl.formatMessage(messages.documentTitle)}</title>
      <AuthHeading title={intl.formatMessage(messages.title)}>
        <FormattedMessage {...messages.intro} />
      </AuthHeading>
      <AuthCard banner={<FailureBanner error={error} />}>
        <Button isFullWidth isDisabled={isWaiting} onPress={onRetry}>
          <FormattedMessage {...messages.retry} />
        </Button>
      </AuthCard>
    </AuthLayout>
  );
}
