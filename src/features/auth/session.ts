import {
  focusManager,
  type QueryClient,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";
import {
  redirect,
  type RegisteredRouter,
  useRouter,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  getGetPlatformSessionQueryKey,
  getPlatformSession,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformSession } from "../../lib/api/generated/model/index.valibot.ts";
import { forgetCsrfToken, isError } from "../../lib/api/request.ts";
import { dropSignInNotice, readNewAccount } from "./sign-in-notice.ts";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /**
     * The address that the sign-in leads to. Not in the URL, where a link from
     * outside could choose it.
     */
    returnTo?: string;
  }
}

export const sessionQuery = queryOptions({
  queryKey: getGetPlatformSessionQueryKey(),
  queryFn: async ({ client, signal }) => {
    const { result } = await getPlatformSession({ signal });
    const last = client.getQueryData<PlatformSession>(
      getGetPlatformSessionQueryKey(),
    );
    // All tabs share the cookie, so somebody else may have signed in in one of
    // them. The data of the last person goes before the new session shows.
    if (last && last.staffId !== result.staffId) removeOtherQueries(client);
    return result;
  },
  // The focus of the window asks again, not every page that reads the session.
  staleTime: Infinity,
  refetchOnWindowFocus: "always",
  // One try can wait 30 seconds, and the page offers "Coba lagi" itself.
  retry: false,
  // The guard has just asked when it sends a signed-out person to the sign-in
  // page, which reads the session too.
  retryOnMount: false,
});

/** For the `beforeLoad` of the pages behind sign-in. */
export async function requireSession(
  queryClient: QueryClient,
  { href }: { href: string },
): Promise<void> {
  const newAccount = readNewAccount(queryClient);
  let session: PlatformSession;
  try {
    session = await queryClient.query(sessionQuery);
  } catch (error) {
    if (isError(error, "E-110006")) {
      redirect({ to: "/sign-in", state: { returnTo: href }, throw: true });
    }
    // A check in the background failed before this one. The API still refuses
    // what the session no longer allows, and the page says what is wrong.
    if (queryClient.getQueryData(sessionQuery.queryKey)) return;
    throw error;
  }

  if (newAccount === undefined) return;
  if (session.email !== newAccount.toLowerCase()) {
    // An API before LUM-361 starts no session after the set-up, and this one
    // belongs to somebody else in this browser.
    forgetSession(queryClient);
    redirect({ to: "/sign-in", throw: true });
  }
  dropSignInNotice(queryClient);
}

export function startSession(
  queryClient: QueryClient,
  session: PlatformSession,
): void {
  removeOtherQueries(queryClient);
  // The answer of a request that still runs would bring back the session of
  // before the sign-in.
  void queryClient.cancelQueries(sessionQuery);
  queryClient.setQueryData(sessionQuery.queryKey, session);
}

/**
 * The session of this browser when it belongs to `email`. For a sign-in that is
 * over: it can have gone through in another tab, or its answer was lost.
 */
export async function findSessionOf(
  queryClient: QueryClient,
  email: string,
): Promise<PlatformSession | undefined> {
  try {
    const { result } = await getPlatformSession();
    if (result.email === email.toLowerCase()) return result;
  } catch {
    // Without an answer the person starts again, as without a session.
    return undefined;
  }
  // The read has taken the token of somebody else. A page that is open with
  // that session by now still needs it.
  if (!queryClient.getQueryData(sessionQuery.queryKey)) forgetCsrfToken();
  return undefined;
}

// Not clear(): a page that already reads the session would stay with the
// removed query and never hear of the next session.
function removeOtherQueries(queryClient: QueryClient): void {
  const [sessionKey] = getGetPlatformSessionQueryKey();
  queryClient.removeQueries({
    predicate: ({ queryKey }) => queryKey[0] !== sessionKey,
  });
}

export function forgetSession(queryClient: QueryClient): void {
  // The open pages hear nothing of clear() and would keep the old session.
  queryClient.getQueryCache().find(sessionQuery)?.reset();
  queryClient.clear();
  forgetCsrfToken();
}

/** For the pages behind sign-in. Undefined from the end of the session on. */
export function useSession(): PlatformSession | undefined {
  // After the end the sign-in page reads the session again. The page that is
  // still open until then must not do it too.
  const { data } = useQuery({
    ...sessionQuery,
    enabled: ({ state }) => state.data !== undefined,
  });
  return data;
}

/** Opens the page that led to the sign-in, or else the start page. */
export async function leaveSignIn(router: RegisteredRouter): Promise<void> {
  const { pathname, state } = router.state.location;
  // The person went Back. That page opens by itself, and until then the sign-in
  // can still be in sight.
  if (!pathname.startsWith("/sign-in")) return;
  await router.navigate({ href: state.returnTo ?? "/", replace: true });
}

/**
 * Reads the session beside the sign-in page and leaves it when there is one.
 * With `waitsForPerson` the first read waits until somebody comes back to the
 * window.
 */
export function useLeaveWhenSignedIn({
  enabled,
  waitsForPerson,
}: {
  enabled: boolean;
  waitsForPerson: boolean;
}): void {
  const router = useRouter();
  const [hasComeBack, setHasComeBack] = useState(false);
  const canRead = enabled && (!waitsForPerson || hasComeBack);
  const { data: session } = useQuery({ ...sessionQuery, enabled: canRead });
  const isLeaving = canRead && session !== undefined;

  useEffect(
    () =>
      focusManager.subscribe((isFocused) => {
        if (isFocused) setHasComeBack(true);
      }),
    [],
  );

  useEffect(() => {
    if (isLeaving) void leaveSignIn(router);
  }, [isLeaving, router]);
}
