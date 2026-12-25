import { defineMessages, FormattedMessage } from "react-intl";
import type { PlatformTenantState } from "../lib/api/generated/model/index.valibot.ts";
import { Badge } from "./ui/badge/badge.tsx";

/** Also for a filter by state. */
export const stateNames = defineMessages({
  trial: { id: "app.subscriptionState.trial", defaultMessage: "Masa coba" },
  active: { id: "app.subscriptionState.active", defaultMessage: "Aktif" },
  grace: { id: "app.subscriptionState.grace", defaultMessage: "Masa tenggang" },
  read_only: {
    id: "app.subscriptionState.readOnly",
    defaultMessage: "Tidak aktif",
  },
  unknown: {
    id: "app.subscriptionState.unknown",
    defaultMessage: "Status tidak dikenal",
  },
  suspended: {
    id: "app.subscriptionState.suspended",
    defaultMessage: "Dibekukan",
  },
});
const tones = {
  trial: "neutral",
  active: "success",
  grace: "warning",
  read_only: "error",
  unknown: "neutral",
  suspended: "error",
} as const;

type SubscriptionStateProps = { state: PlatformTenantState };

export function SubscriptionState({ state }: SubscriptionStateProps) {
  // A later release of the API can add a state.
  const known = Object.hasOwn(tones, state) ? state : "unknown";
  return (
    <Badge tone={tones[known]}>
      <FormattedMessage {...stateNames[known]} />
    </Badge>
  );
}
