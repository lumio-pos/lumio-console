import { type ReactNode, useId, useRef } from "react";
import { VisuallyHidden } from "react-aria-components";
import { defineMessage, FormattedMessage } from "react-intl";
import { Spinner } from "../spinner/spinner.tsx";
import { LoadMore, type LoadMoreProps } from "./load-more.tsx";
import { Pagination, type PaginationProps } from "./pagination.tsx";
import { SkeletonRows } from "./skeleton-rows.tsx";
import styles from "./table.module.css";

const loadingMessage = defineMessage({
  id: "ui.table.loading",
  defaultMessage: "Memuat",
});

type TableProps = {
  /** Names the table for a screen reader. */
  caption: string;
  /** In pixels. In less room the table scrolls sideways. */
  minWidth: number;
  /** There are no rows yet, so placeholders stand below the headings. */
  isLoading?: boolean;
  /** The rows are from before the last change of the search, sort or page. */
  isOutdated?: boolean;
  /** Left out for a list that comes in one piece. */
  pagination?: PaginationProps;
  /** For a list without pages, while it has more rows. */
  loadMore?: LoadMoreProps;
  /**
   * The thead and the tbody. The headings set the width of their columns, and
   * the one without a width takes the rest.
   */
  children: ReactNode;
};

export function Table({
  caption,
  minWidth,
  isLoading = false,
  isOutdated = false,
  pagination,
  loadMore,
  children,
}: TableProps) {
  const captionId = useId();
  const scrollerRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <div className={styles.card}>
        <div
          ref={scrollerRef}
          role="region"
          aria-labelledby={captionId}
          // Without the focus the keyboard cannot scroll it on a narrow screen.
          tabIndex={0}
          className={styles.scroller}
        >
          <div style={{ minWidth }}>
            <table
              aria-busy={isLoading || isOutdated}
              className={`lumio-text-body-m ${styles.table}`}
            >
              <VisuallyHidden elementType="caption" id={captionId}>
                {caption}
              </VisuallyHidden>
              {children}
            </table>
            {isLoading && <SkeletonRows />}
          </div>
        </div>
        <div role="status">
          {isLoading && (
            <VisuallyHidden>
              <FormattedMessage {...loadingMessage} />
            </VisuallyHidden>
          )}
          {isOutdated && (
            <div className={styles.pending}>
              <Spinner />
            </div>
          )}
        </div>
      </div>
      {pagination && (
        <Pagination
          {...pagination}
          onPageChange={(page) => {
            // The next rows are read from the top, and a button that ends up
            // disabled would drop the focus.
            scrollerRef.current?.focus({ preventScroll: true });
            pagination.onPageChange(page);
          }}
        />
      )}
      {loadMore && <LoadMore {...loadMore} focusAfterRef={scrollerRef} />}
    </>
  );
}
