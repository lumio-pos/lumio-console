import type { QueryClient } from "@tanstack/react-query";
import {
  CatchNotFound,
  createRootRouteWithContext,
  Link,
  Outlet,
} from "@tanstack/react-router";
import { defineMessages, FormattedMessage } from "react-intl";
import styles from "./__root.module.css";

const messages = defineMessages({
  notFoundTitle: {
    id: "app.notFound.title",
    defaultMessage: "Halaman tidak ditemukan",
  },
  notFoundHome: {
    id: "app.notFound.home",
    defaultMessage: "Ke halaman utama",
  },
  errorTitle: {
    id: "app.error.title",
    defaultMessage: "Ada yang tidak beres",
  },
  errorDescription: {
    id: "app.error.description",
    defaultMessage:
      "Cek koneksi internetmu, lalu muat ulang halaman ini. Kalau masih terjadi, coba lagi nanti.",
  },
  errorReload: {
    id: "app.error.reload",
    defaultMessage: "Muat ulang halaman",
  },
});

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    component: RootLayout,
    notFoundComponent: NotFoundPage,
  },
);

function RootLayout() {
  return (
    <main className={styles.page}>
      {/* With a default error component, the router ties a notFound() that a
          page throws while it renders to that page, and this route misses it. */}
      <CatchNotFound fallback={() => <NotFoundPage />}>
        <Outlet />
      </CatchNotFound>
    </main>
  );
}

function NotFoundPage() {
  return (
    <>
      <h1 className="lumio-text-headline">
        <FormattedMessage {...messages.notFoundTitle} />
      </h1>
      <Link to="/" className={`lumio-text-label ${styles.action}`}>
        <FormattedMessage {...messages.notFoundHome} />
      </Link>
    </>
  );
}

export function ErrorPage() {
  return (
    <>
      <h1 className="lumio-text-headline">
        <FormattedMessage {...messages.errorTitle} />
      </h1>
      <p>
        <FormattedMessage {...messages.errorDescription} />
      </p>
      <button
        type="button"
        className={`lumio-text-label ${styles.action}`}
        onClick={() => window.location.reload()}
      >
        <FormattedMessage {...messages.errorReload} />
      </button>
    </>
  );
}
