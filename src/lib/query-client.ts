import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { getGetPlatformSessionQueryKey } from "./api/generated/endpoints.ts";
import { ApiError, ApiTimeoutError, type ErrorCode } from "./api/request.ts";

const maxRetries = 2;

// What a request is refused with when the session in memory is out of date:
// another tab has signed in again, or the role of the person changed.
const outdatedSessionCodes: ErrorCode[] = ["E-110007", "E-110011"];

export function createQueryClient(): QueryClient {
  const onError = (error: Error) => readRightsAgain(client, error);
  const client: QueryClient = new QueryClient({
    // Unlike in lumio-web a refused read counts too, because a page asks only
    // for what the session allows.
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      // By default a request waits without an error while the browser is
      // offline, and a write is sent later, when the user has moved on.
      mutations: { networkMode: "always" },
      queries: {
        networkMode: "always",
        // Off by default with this network mode.
        refetchOnReconnect: true,
        retry: (failureCount, error) =>
          failureCount < maxRetries &&
          !isClientError(error) &&
          !(error instanceof ApiTimeoutError),
      },
    },
  });
  return client;
}

/**
 * Returns nothing to wait for. A mutation waits for what this callback returns
 * before it tells the form about the error.
 */
function readRightsAgain(client: QueryClient, error: Error): void {
  if (!(error instanceof ApiError)) return;
  const queryKey = getGetPlatformSessionQueryKey();
  // The refusal of this read itself would start it again without end.
  if (client.getQueryState(queryKey)?.error === error) return;
  if (outdatedSessionCodes.some((code) => error.hasCode(code))) {
    // The refusals of one page come together and share one read.
    void client.refetchQueries({ queryKey }, { cancelRefetch: false });
  }
}

// The server gives the same 4xx answer to the same request, so a retry only
// delays the message to the user.
function isClientError(error: Error) {
  return (
    error instanceof ApiError &&
    error.status !== null &&
    error.status >= 400 &&
    error.status < 500
  );
}
