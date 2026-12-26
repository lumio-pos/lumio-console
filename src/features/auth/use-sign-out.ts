import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useDeletePlatformSession } from "../../lib/api/generated/endpoints.ts";
import { forgetSession, sessionQuery } from "./session.ts";

/** `returnTo` is for a person who signs in again at once. */
export function useSignOut({ returnTo }: { returnTo?: string } = {}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { mutate, isPending, error, reset } = useDeletePlatformSession({
    mutation: {
      onMutate: () =>
        queryClient.getQueryData(sessionQuery.queryKey)?.csrfToken,
      // Also runs when the session ended before the answer. By then the next
      // person may have signed in, and that session stays.
      onSuccess: (_result, _variables, endedToken) => {
        const current = queryClient.getQueryData(sessionQuery.queryKey);
        if (current?.csrfToken !== endedToken) return;
        forgetSession(queryClient);
        void router.navigate({
          to: "/sign-in",
          state: { returnTo },
          replace: true,
        });
      },
    },
  });

  // The next page does not start with a message about something done before it.
  useEffect(() => {
    if (error) return router.subscribe("onBeforeNavigate", reset);
  }, [error, reset, router]);

  return { signOut: () => mutate(), isSigningOut: isPending, error };
}
