import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { Button } from "../../components/ui/button/button.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import type { PlatformTenantSuspension } from "../../lib/api/generated/model/index.valibot.ts";
import { daysUntil } from "../../lib/wib.ts";

const sinceMessages = defineMessages<{
  today: { time: string };
  earlier: { date: string; time: string };
}>({
  today: {
    id: "shops.suspended.today",
    defaultMessage: "Toko dibekukan sejak hari ini, {time}",
  },
  earlier: {
    id: "shops.suspended.earlier",
    defaultMessage: "Toko dibekukan sejak {date}, {time}",
  },
});
const reasonMessage = defineMessage<{ reason: string; name: string }>({
  id: "shops.suspended.reason",
  defaultMessage: "{reason} Dibekukan oleh {name}.",
});
const endMessage = defineMessage({
  id: "shops.suspended.end",
  defaultMessage: "Aktifkan lagi",
});

type SuspensionBannerProps = {
  suspension: PlatformTenantSuspension;
  /** Left out for a role that may not do it. */
  onEnd?: () => void;
};

/** Above everything else about a shop, since when and why it is suspended. */
export function SuspensionBanner({
  suspension: { at, actorName, reason },
  onEnd,
}: SuspensionBannerProps) {
  const intl = useIntl();
  const time = intl.formatTime(at, { timeStyle: "short" });
  return (
    <StatusBanner
      tone="error"
      title={
        daysUntil(new Date(at)) === 0
          ? intl.formatMessage(sinceMessages.today, { time })
          : intl.formatMessage(sinceMessages.earlier, {
              date: intl.formatDate(at, { dateStyle: "medium" }),
              time,
            })
      }
      action={
        onEnd && (
          <Button variant="secondary" onPress={onEnd}>
            <FormattedMessage {...endMessage} />
          </Button>
        )
      }
    >
      <FormattedMessage
        {...reasonMessage}
        values={{
          reason: /[.!?]$/.test(reason) ? reason : `${reason}.`,
          name: actorName,
        }}
      />
    </StatusBanner>
  );
}
