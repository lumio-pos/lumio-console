import { defineMessages, FormattedMessage } from "react-intl";
import type { SubscriptionStatus } from "../lib/api/generated/model/index.valibot.ts";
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

export function SubscriptionState({
  status: { state, suspendedAt },
}: {
  status: SubscriptionStatus;
}) {
  // A later release of the API can add a state.
  const known = Object.hasOwn(tones, state) ? state : "unknown";
  // The state of a suspended shop is the one that its dates give. v0.3.0 of
  // the API does not send `suspendedAt` yet, so a missing one counts as null.
  const shown = suspendedAt ? "suspended" : known;
  return (
    <Badge tone={tones[shown]}>
      <FormattedMessage {...stateNames[shown]} />
    </Badge>
  );
}
