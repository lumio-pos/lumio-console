import type { ReactNode } from "react";
import styles from "./toolbar.module.css";

/** The search and the filters above a list. */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className={styles.toolbar}>{children}</div>;
}

/**
 * How many rows the list has, such as "58 toko", at the right end of a Toolbar.
 * It stays while the number is not known yet, because a screen reader says only
 * what changes in it.
 */
export function RowCount({ children }: { children: ReactNode }) {
  return (
    <p role="status" className={`lumio-text-body-m ${styles.count}`}>
      {children}
    </p>
  );
}
