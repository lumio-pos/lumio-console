import { useSyncExternalStore } from "react";
import { ApiError } from "./api/request.ts";

/**
 * Whole minutes until the API takes requests again after too many of them, and
 * 0 from then on. Null for a failure that brings no wait. Unlike in lumio-web
 * not a part of FailureBanner, because a button has to wait too.
 */
export function useWaitMinutes(error: Error | null): number | null {
  const endsAt =
    error instanceof ApiError && error.hasCode("E-100007")
      ? error.receivedAt + (error.retryAfterSeconds ?? 60) * 1000
      : null;

  // Read from the clock at every tick, because timers stop while a computer
  // sleeps.
  return useSyncExternalStore(
    endsAt === null ? subscribeToNothing : subscribeToClock,
    () =>
      endsAt === null
        ? null
        : Math.max(0, Math.ceil((endsAt - Date.now()) / 60_000)),
  );
}

function subscribeToClock(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

function subscribeToNothing() {
  return () => {};
}
