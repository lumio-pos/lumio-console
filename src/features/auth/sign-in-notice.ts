import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

export type SignInNotice =
  // Unlike in lumio-web without the email, because nothing of a session may stay
  // on the page after its end.
  | { kind: "session-ended"; email?: undefined }
  | {
      kind: "account-ready" | "passkey-ready" | "passkey-in-doubt";
      email: string;
    };

// In memory only: the email must not reach the URL, the history or web storage.
const notices = new WeakMap<QueryClient, SignInNotice>();
// Beside the notices, because a sign-out that failed leaves none.
const idleEnds = new WeakSet<QueryClient>();

/** Leaves a notice for the next visit of the sign-in page. */
export function leaveSignInNotice(
  queryClient: QueryClient,
  notice: SignInNotice,
): void {
  notices.set(queryClient, notice);
}

/**
 * The email of the account that was set up here, until the app opens with it or
 * the sign-in page has shown the notice.
 */
export function readNewAccount(queryClient: QueryClient): string | undefined {
  return notices.get(queryClient)?.email;
}

export function dropSignInNotice(queryClient: QueryClient): void {
  notices.delete(queryClient);
}

/** Says that the next visit of the sign-in page may start with nobody there. */
export function leaveIdleEnd(queryClient: QueryClient): void {
  idleEnds.add(queryClient);
}

/** What was left for this visit. The next visit starts without it. */
export function useSignInArrival(): {
  notice: SignInNotice | undefined;
  isAfterIdleEnd: boolean;
} {
  const queryClient = useQueryClient();
  const [arrival] = useState(() => ({
    notice: notices.get(queryClient),
    isAfterIdleEnd: idleEnds.has(queryClient),
  }));

  // Not while rendering, because React may render a page twice before it shows.
  useEffect(() => {
    notices.delete(queryClient);
    idleEnds.delete(queryClient);
  }, [queryClient]);

  return arrival;
}
