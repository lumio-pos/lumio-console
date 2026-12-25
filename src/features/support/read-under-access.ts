import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { getGetPlatformSupportAccessQueryKey } from "../../lib/api/generated/endpoints.ts";
import { isError } from "../../lib/api/request.ts";

/**
 * Asks how the access stands now. Without an answer the state from before must
 * not keep the sales open.
 */
export async function refreshAccess(
  queryClient: QueryClient,
  tenantId: string,
) {
  const queryKey = getGetPlatformSupportAccessQueryKey(tenantId);
  await queryClient.refetchQueries({ queryKey, exact: true });
  if (queryClient.getQueryState(queryKey)?.status === "error") {
    await queryClient.resetQueries({ queryKey, exact: true });
  }
}

/**
 * Every read that needs a running access goes through here. When the API
 * refuses one because the access is over, the state of the access is read
 * first, so that the page says who ended it instead of showing a failure.
 */
export function useReadUnderAccess(tenantId: string) {
  const queryClient = useQueryClient();
  return async <Body>(read: () => Promise<Body>): Promise<Body> => {
    try {
      return await read();
    } catch (error) {
      if (isError(error, "E-700030"))
        await refreshAccess(queryClient, tenantId);
      throw error;
    }
  };
}

/**
 * For a query that is an entry in the log. It is read when somebody opens it
 * and not again by itself, also not after a failure, and nothing of it stays in
 * memory after that.
 */
export const readOnce = {
  staleTime: Infinity,
  gcTime: 0,
  // An answer that got lost is in the log all the same.
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;
