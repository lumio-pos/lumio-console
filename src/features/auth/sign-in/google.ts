import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  getPlatformSignInMethods,
  startPlatformGoogleSignIn,
} from "../../../lib/api/generated/endpoints.ts";
import type { PlatformGoogleSignInConfirm } from "../../../lib/api/generated/model/index.valibot.ts";
import { isError } from "../../../lib/api/request.ts";
import type { Setback } from "./notice-banner.tsx";

type GoogleReturn = PlatformGoogleSignInConfirm | "incomplete";

// In memory only: the code must not reach the URL, the history or web storage.
const returns = new WeakMap<QueryClient, GoogleReturn>();

/**
 * For the `beforeLoad` of the address that Google sends the browser to. It leads
 * on to the sign-in page, which takes what Google gave out of the address and
 * the history before anything is sent.
 */
export function openGoogleReturn(queryClient: QueryClient): void {
  // Not the search of the router, which reads a `state` of digits as a number
  // and can give it back in another form.
  const search = new URLSearchParams(window.location.search);
  const code = search.get("code");
  const state = search.get("state");
  returns.set(queryClient, code && state ? { code, state } : "incomplete");
  redirect({ to: "/sign-in", replace: true, throw: true });
}

// The email is the way in that always works, so the page does not wait longer.
const SWITCH_TIME = 500;

/**
 * Whether the API takes a sign-in with Google. Read before the page shows, so
 * that nothing on it moves later. Without an answer in time the page has the
 * email alone, and nobody is told: that way in still works.
 */
export async function readGoogleSwitch(): Promise<boolean> {
  try {
    const { result } = await getPlatformSignInMethods({
      signal: AbortSignal.timeout(SWITCH_TIME),
    });
    return result.google;
  } catch {
    return false;
  }
}

/** What Google gave for this visit. The next visit starts without it. */
export function useGoogleReturn(): GoogleReturn | undefined {
  const queryClient = useQueryClient();
  const [last] = useState(() => returns.get(queryClient));

  // Not while rendering, because React may render a page twice before it shows.
  useEffect(() => {
    returns.delete(queryClient);
  }, [queryClient]);

  return last;
}

// As long as a request to the API gets on a slow connection.
const LEAVE_TIME = 30_000;

class GoogleNotReached extends Error {}

/**
 * Sends the whole page to Google, unless the person has left it by then. Comes
 * back only when the browser did not get there.
 */
export async function goToGoogle(isStillHere: () => boolean): Promise<void> {
  const { result } = await startPlatformGoogleSignIn();
  if (!isStillHere()) return;
  window.location.assign(checkedAddress(result.authorizationUrl));
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, LEAVE_TIME);
    // Back can bring this page out of the memory of the browser. It loads again
    // then, and the stop below would end that.
    window.addEventListener("pagehide", () => clearTimeout(timer), {
      once: true,
    });
  });
  if (!isStillHere()) return;
  // Or a late page of Google would take the place of what the person does next.
  window.stop();
  throw new GoogleNotReached();
}

function checkedAddress(authorizationUrl: string): string {
  const { origin, href } = new URL(authorizationUrl);
  const isGoogle = origin === "https://accounts.google.com";
  // The example server plays Google. DEV is false in every build, so the build
  // drops this.
  const isExample =
    import.meta.env.DEV &&
    import.meta.env.MODE === "draft" &&
    origin === window.location.origin;
  if (!isGoogle && !isExample) {
    throw new Error("The address for the sign-in with Google is not at Google");
  }
  return href;
}

/**
 * Only for a failure on the way through Google: elsewhere these codes mean
 * something else. Undefined for what any page can meet.
 */
export function googleSetback(error: Error): Setback | undefined {
  if (error instanceof GoogleNotReached || isError(error, "E-700026")) {
    return "google-incomplete";
  }
  if (isError(error, "E-700001")) return "google-refused";
  if (isError(error, "E-700032")) return "google-unavailable";
  if (isError(error, "E-700036")) return "google-off";
  return undefined;
}
