import { defineMessage, defineMessages, FormattedMessage } from "react-intl";
import { Badge } from "../../components/ui/badge/badge.tsx";
import type { PlatformTill } from "../../lib/api/generated/model/index.valibot.ts";
import { daysUntil } from "../../lib/wib.ts";

/** A till that locks in so many days or fewer needs somebody now. */
const WARNING_DAYS = 3;

const messages = defineMessages({
  active: { id: "support.till.active", defaultMessage: "Aktif" },
  locked: { id: "support.till.locked", defaultMessage: "Terkunci" },
});
const soonMessage = defineMessage<{ days: number }>({
  id: "support.till.soon",
  defaultMessage:
    "{days, plural, =0 {Terkunci hari ini} other {# hari lagi terkunci}}",
});

/** Also of a till that has locked since the page was read. */
export function isLocked({ state, locksAt }: PlatformTill): boolean {
  return state === "locked" || Date.parse(locksAt) <= Date.now();
}

export function TillStatus({ till }: { till: PlatformTill }) {
  if (isLocked(till)) {
    return (
      <Badge tone="error">
        <FormattedMessage {...messages.locked} />
      </Badge>
    );
  }
  const days = daysUntil(new Date(till.locksAt));
  return days <= WARNING_DAYS ? (
    <Badge tone="warning">
      <FormattedMessage {...soonMessage} values={{ days }} />
    </Badge>
  ) : (
    <Badge tone="success">
      <FormattedMessage {...messages.active} />
    </Badge>
  );
}
