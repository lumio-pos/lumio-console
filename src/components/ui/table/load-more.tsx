import { type RefObject, useLayoutEffect, useRef } from "react";
import { defineMessage, FormattedMessage } from "react-intl";
import { FailureBanner } from "../../failure-banner.tsx";
import { Button } from "../button/button.tsx";
import styles from "./load-more.module.css";

const loadMoreMessage = defineMessage({
  id: "ui.table.loadMore",
  defaultMessage: "Muat lebih banyak",
});

export type LoadMoreProps = {
  isPending: boolean;
  /** Why the next rows did not come. */
  error: Error | null;
  onPress: () => void;
};

/** Adds the next rows to a list that has no pages. */
export function LoadMore({
  isPending,
  error,
  onPress,
  focusAfterRef,
}: LoadMoreProps & { focusAfterRef: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLDivElement>(null);

  // The button goes away with the last rows, and would drop the focus.
  useLayoutEffect(() => {
    const node = ref.current;
    const next = focusAfterRef.current;
    return () => {
      if (node?.contains(document.activeElement)) {
        next?.focus({ preventScroll: true });
      }
    };
  }, [focusAfterRef]);

  return (
    <div ref={ref} className={styles.more}>
      <FailureBanner error={error} />
      <Button
        size="small"
        variant="secondary"
        isPending={isPending}
        onPress={onPress}
      >
        <FormattedMessage {...loadMoreMessage} />
      </Button>
    </div>
  );
}
