import type { QueryClient } from "@tanstack/react-query";
import { type ParsedLocation, redirect } from "@tanstack/react-router";

// In memory only: the token must not reach the URL, which others can see and
// copy, the history or web storage.
const setupTokens = new WeakMap<QueryClient, string | undefined>();

/**
 * For the `beforeLoad` of the address in the mail. The page itself has another
 * address, so a link that is opened in the same tab always loads a new page.
 */
export function openSetupLink(
  queryClient: QueryClient,
  { hash }: ParsedLocation,
): void {
  setupTokens.set(queryClient, /^token=([0-9a-f]{64})$/.exec(hash)?.[1]);
  redirect({ to: "/setup/account", throw: true });
}

/** Undefined after a reload, and once the set-up has ended. */
export function readSetupToken(queryClient: QueryClient): string | undefined {
  return setupTokens.get(queryClient);
}

export function forgetSetupToken(queryClient: QueryClient): void {
  setupTokens.delete(queryClient);
}
