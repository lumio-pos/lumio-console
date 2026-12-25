import type { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { PagePending } from "./components/page-pending.tsx";
import { forgetSession } from "./features/auth/session.ts";
import {
  leaveIdleEnd,
  leaveSignInNotice,
} from "./features/auth/sign-in-notice.ts";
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

  setSessionEndedHandler((end) => {
    // Also one that failed: only its answer may be lost, and the session over.
    const hasAskedSignOut =
      queryClient.getMutationCache().find({
        mutationKey: getDeletePlatformSessionMutationKey(),
      }) !== undefined;
    if (!hasAskedSignOut) {
      leaveSignInNotice(queryClient, { kind: "session-ended" });
    }
    if (end === "idle") leaveIdleEnd(queryClient);
    forgetSession(queryClient);
    void router.navigate({
      to: "/sign-in",
      // A sign-out in this tab leaves nothing behind for whoever signs in next.
      state: hasAskedSignOut ? {} : { returnTo: router.state.location.href },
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
