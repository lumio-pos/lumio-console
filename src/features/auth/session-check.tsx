import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { ApiError } from "../../lib/api/request.ts";
import { AuthCard } from "./components/auth-card.tsx";
import { AuthHeading } from "./components/auth-heading.tsx";
import { AuthLayout } from "./components/auth-layout.tsx";

const messages = defineMessages({
  failedTitle: {
    id: "auth.sessionCheck.failedTitle",
    defaultMessage: "Lumio Console belum bisa dibuka",
  },
  failedIntro: {
    id: "auth.sessionCheck.failedIntro",
    defaultMessage: "Kami belum bisa mengecek apakah kamu sudah masuk.",
  },
  retry: { id: "auth.sessionCheck.retry", defaultMessage: "Coba lagi" },
});

export function SessionCheckFailed({ error }: ErrorComponentProps) {
  const intl = useIntl();
  const router = useRouter();
  // A shell that broke is not a failed check. The root route shows that one.
  if (!(error instanceof ApiError)) throw error;

  return (
    <AuthLayout>
      <AuthHeading title={intl.formatMessage(messages.failedTitle)}>
        <FormattedMessage {...messages.failedIntro} />
      </AuthHeading>
      <AuthCard banner={<FailureBanner error={error} />}>
        <Button isFullWidth onPress={() => void router.invalidate()}>
          <FormattedMessage {...messages.retry} />
        </Button>
      </AuthCard>
    </AuthLayout>
  );
}
