import type { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { PagePending } from "./components/page-pending.tsx";
import { forgetSession, sessionQuery } from "./features/auth/session.ts";
import { leaveSignInNotice } from "./features/auth/sign-in-notice.ts";
import { getDeletePlatformSessionMutationKey } from "./lib/api/generated/endpoints.ts";
import { setSessionEndedHandler } from "./lib/api/request.ts";
import { routeTree } from "./routeTree.gen.ts";

export function createAppRouter(queryClient: QueryClient) {
  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPendingComponent: PagePending,
    scrollRestoration: true,
  });

  // The router has just scrolled the new page to its top. On a short screen that
  // hides a field that opened with the focus.
  router.subscribe("onRendered", () => {
    if (document.activeElement instanceof HTMLInputElement) {
      document.activeElement.scrollIntoView({ block: "nearest" });
    }
  });

  setSessionEndedHandler(() => {
    const isSigningOut =
      queryClient.isMutating({
        mutationKey: getDeletePlatformSessionMutationKey(),
      }) > 0;
    const ended = queryClient.getQueryData(sessionQuery.queryKey);
    if (ended && !isSigningOut) {
      leaveSignInNotice(queryClient, { email: ended.email });
    }
    forgetSession(queryClient);
    void router.navigate({
      to: "/sign-in",
      // A sign-out leaves nothing behind for whoever signs in next.
      state: isSigningOut ? {} : { returnTo: router.state.location.href },
      replace: true,
    });
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
