import {
  CatchBoundary,
  createFileRoute,
  Outlet,
  useMatches,
} from "@tanstack/react-router";
import { FailureBanner } from "../components/failure-banner.tsx";
import { AppShell } from "../components/layout/app-shell.tsx";
import { NoAccessPage } from "../components/layout/no-access-page.tsx";
import { PageCrashed } from "../components/layout/page-crashed.tsx";
import { Sidebar } from "../components/layout/sidebar.tsx";
import { PagePending } from "../components/page-pending.tsx";
import { ToastProvider } from "../components/ui/toast/toast-provider.tsx";
import { SessionCheckFailed } from "../features/auth/session-check.tsx";
import { requireSession, useSession } from "../features/auth/session.ts";
import { useSignOut } from "../features/auth/use-sign-out.ts";
import type { PlatformSession } from "../lib/api/generated/model/index.valibot.ts";
import { navigation } from "./-navigation.ts";

export const Route = createFileRoute("/_signed-in")({
  // Keeps the error page in the main bundle. It says that there is no
  // connection, so it cannot be loaded over one.
  codeSplitGroupings: [["component"]],
  beforeLoad: ({ context, location }) =>
    requireSession(context.queryClient, location),
  component: SignedInLayout,
  errorComponent: SessionCheckFailed,
});

function SignedInLayout() {
  const session = useSession();
  // From the end of the session until the sign-in page shows, nothing that
  // reads the API may stay: it would ask again at its next render.
  return session ? (
    // Another person starts with a new shell and a new page.
    <Shell key={session.staffId} session={session} />
  ) : (
    <PagePending />
  );
}

function Shell({ session }: { session: PlatformSession }) {
  const { signOut, isSigningOut, error } = useSignOut();
  // Not the location, which changes before the page does.
  const match = useMatches({ select: (matches) => matches.at(-1) });
  // The rule of an entry holds for the pages below it too. With the slash "/"
  // is only the start page.
  const page = navigation.find(({ to }) =>
    `${match?.pathname}/`.startsWith(`${to}/`),
  );
  return (
    <AppShell
      sidebar={
        <Sidebar
          items={navigation}
          session={session}
          isSigningOut={isSigningOut}
          onSignOut={signOut}
        />
      }
      banner={<FailureBanner error={error} />}
    >
      <ToastProvider>
        {page && !page.canOpen(session) ? (
          <NoAccessPage name={page.name} home={navigation[0]} />
        ) : (
          <CatchBoundary
            // New at each navigation, also at one to the same page, which loads
            // code that is missing once more.
            getResetKey={() => match}
            errorComponent={PageCrashed}
          >
            <Outlet />
          </CatchBoundary>
        )}
      </ToastProvider>
    </AppShell>
  );
}
