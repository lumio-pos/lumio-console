import type { UseQueryResult } from "@tanstack/react-query";
import { type ReactNode, useRef } from "react";
import { defineMessages, FormattedMessage } from "react-intl";
import statusError from "../assets/status-error.svg";
import type { ApiError } from "../lib/api/request.ts";
import { FailureBanner, useFailure } from "./failure-banner.tsx";
import { StateCard } from "./layout/state-card.tsx";
import styles from "./loaded-content.module.css";
import { Button } from "./ui/button/button.tsx";

const messages = defineMessages({
  failed: {
    id: "app.loadedContent.failed",
    defaultMessage:
      "Data belum sampai ke sini. Cek koneksi internet kamu, lalu coba lagi.",
  },
  waitOver: {
    id: "app.loadedContent.waitOver",
    defaultMessage: "Sekarang kamu bisa coba lagi.",
  },
  retry: { id: "app.loadedContent.retry", defaultMessage: "Coba lagi" },
});

type LoadedContentProps<Data> = {
  query: Pick<
    UseQueryResult<Data, ApiError>,
    "data" | "error" | "isFetching" | "refetch"
  >;
  /** Says what is missing: "Daftar toko belum bisa dibuka". */
  failureTitle: string;
  /** Holds the place until the first answer. */
  pending: ReactNode;
  /** Shows an answer. */
  children: (data: Data) => ReactNode;
};

/** The part of a page that comes from a query. */
export function LoadedContent<Data>({
  query: { data, error, isFetching, refetch },
  failureTitle,
  pending,
  children,
}: LoadedContentProps<Data>) {
  const contentRef = useRef<HTMLDivElement>(null);

  function retry() {
    // The pressed button goes away with the failure.
    contentRef.current?.focus({ preventScroll: true });
    void refetch();
  }

  function renderContent() {
    if (data !== undefined) return children(data);
    if (error === null) return pending;
    return (
      // A screen reader says it, because nothing moves the focus to it.
      <div role="alert">
        <StateCard
          illustration={statusError}
          title={failureTitle}
          headingLevel={2}
          action={
            <Button onPress={retry}>
              <FormattedMessage {...messages.retry} />
            </Button>
          }
        >
          <FailureReason error={error} />
        </StateCard>
      </div>
    );
  }

  return (
    <div ref={contentRef} tabIndex={-1} className={styles.content}>
      {/* An answer stays when it could not be read again. */}
      {error && data !== undefined && (
        <div className={styles.failure}>
          <FailureBanner error={error} />
          <Button
            variant="secondary"
            size="small"
            isPending={isFetching}
            onPress={retry}
          >
            <FormattedMessage {...messages.retry} />
          </Button>
        </div>
      )}
      {renderContent()}
    </div>
  );
}

function FailureReason({ error }: { error: ApiError }) {
  const failure = useFailure(error);
  // Without an answer the connection is the first thing to look at.
  if (error.status === null) return <FormattedMessage {...messages.failed} />;
  return failure?.text ?? <FormattedMessage {...messages.waitOver} />;
}
