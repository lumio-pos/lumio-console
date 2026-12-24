import { defineMessage, defineMessages, FormattedMessage } from "react-intl";
import { daysUntil } from "../lib/wib.ts";

const messages = defineMessages<{
  ahead: { days: number };
  past: { days: number };
}>({
  ahead: {
    id: "app.daysLeft.ahead",
    defaultMessage: "{days, number} hari lagi",
  },
  past: {
    id: "app.daysLeft.past",
    defaultMessage: "Lewat {days, number} hari",
  },
});
const todayMessage = defineMessage({
  id: "app.daysLeft.today",
  defaultMessage: "Hari ini",
});

/** How far a date is from today: "7 hari lagi", "Hari ini" or "Lewat 4 hari". */
export function DaysLeft({ date }: { date: Date }) {
  const days = daysUntil(date);
  if (days === 0) return <FormattedMessage {...todayMessage} />;
  return days > 0 ? (
    <FormattedMessage {...messages.ahead} values={{ days }} />
  ) : (
    <FormattedMessage {...messages.past} values={{ days: -days }} />
  );
}
