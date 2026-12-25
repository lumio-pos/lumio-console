import { type ReactNode, useRef } from "react";
import type { LoadMoreProps } from "../../components/ui/table/load-more.tsx";
import { LoadMore } from "../../components/ui/table/load-more.tsx";
import type { PlatformFailedOperation } from "../../lib/api/generated/model/index.valibot.ts";
import { FailedOperationCard } from "./failed-operation-card.tsx";
import styles from "./failed-operations.module.css";

type FailedOperationsProps = {
  operations: PlatformFailedOperation[];
  loadMore: LoadMoreProps | undefined;
  hasTill?: boolean;
  renderAction?: (operation: PlatformFailedOperation) => ReactNode;
};

/** Newest first, as the API gives them. */
export function FailedOperations({
  operations,
  loadMore,
  hasTill,
  renderAction,
}: FailedOperationsProps) {
  const listRef = useRef<HTMLUListElement>(null);
  return (
    <>
      <ul ref={listRef} tabIndex={-1} className={styles.list}>
        {operations.map((operation) => (
          <FailedOperationCard
            key={operation.id}
            operation={operation}
            hasTill={hasTill}
            action={renderAction?.(operation)}
          />
        ))}
      </ul>
      {loadMore && <LoadMore {...loadMore} focusAfterRef={listRef} />}
    </>
  );
}
