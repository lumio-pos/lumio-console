import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { defineMessage, type IntlShape } from "react-intl";
import { refreshAccess } from "./read-under-access.ts";

/** In minutes. Below zero the access is over by the clock of the computer. */
const FIRST_QUESTION = { at: -1, wait: 1 };

const timeLeftMessage = defineMessage<{ hours: number; minutes: number }>({
  id: "support.timeLeft",
  defaultMessage:
    "{hours, plural, =0 {{minutes, plural, =0 {kurang dari 1 menit} other {# menit}}} other {# jam{minutes, plural, =0 {} other { # menit}}}}",
});

/** Whole minutes: "21 jam 14 menit". */
export function formatTimeLeft(intl: IntlShape, minutesLeft: number): string {
  const total = Math.max(0, minutesLeft);
  return intl.formatMessage(timeLeftMessage, {
    hours: Math.floor(total / 60),
    minutes: total % 60,
  });
}

/**
 * Whole minutes until the access ends, by the clock of the computer and without
 * a request. At the end it asks the API, which alone decides that, and then
 * again and again: a clock that runs ahead asks too early. Each wait is twice
 * the last one, because a request keeps the session open for somebody who has
 * left.
 */
export function useMinutesLeft(tenantId: string, expiresAt: string): number {
  const queryClient = useQueryClient();
  // Read from the clock at every tick, because timers stop while a computer
  // sleeps.
  const minutesLeft = useSyncExternalStore(subscribeToClock, () =>
    Math.floor((Date.parse(expiresAt) - Date.now()) / 60_000),
  );
  const next = useRef(FIRST_QUESTION);
  useEffect(() => {
    if (minutesLeft >= 0) {
      next.current = FIRST_QUESTION;
    } else if (minutesLeft <= next.current.at) {
      const { wait } = next.current;
      next.current = { at: minutesLeft - wait, wait: wait * 2 };
      void refreshAccess(queryClient, tenantId);
    }
  }, [minutesLeft, queryClient, tenantId]);
  return minutesLeft;
}

function subscribeToClock(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}
