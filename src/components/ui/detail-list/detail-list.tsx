import type { ReactNode } from "react";
import styles from "./detail-list.module.css";

/** Names with their values below each other. */
export function DetailList({ children }: { children: ReactNode }) {
  return <dl className={`lumio-text-body-m ${styles.list}`}>{children}</dl>;
}

type DetailProps = { name: string; children: ReactNode };

/** A line of a DetailList. */
export function Detail({ name, children }: DetailProps) {
  return (
    <div className={styles.line}>
      <dt className={styles.name}>{name}</dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  );
}
