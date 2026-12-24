import type { ReactNode } from "react";
import styles from "./two-lines.module.css";

type TwoLinesProps = {
  /** The second line, in small print. */
  detail: ReactNode;
  children: ReactNode;
};

/** The content of a cell with two lines. */
export function TwoLines({ detail, children }: TwoLinesProps) {
  return (
    <>
      <div className={styles.line}>{children}</div>
      <div className={`lumio-text-caption ${styles.line} ${styles.detail}`}>
        {detail}
      </div>
    </>
  );
}
