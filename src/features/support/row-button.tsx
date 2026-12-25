import type { ReactNode } from "react";
import styles from "./row-button.module.css";

type RowButtonProps = { onPress: () => void; children: ReactNode };

/** As RowLink, for a row that opens a drawer instead of a page. */
export function RowButton({ onPress, children }: RowButtonProps) {
  return (
    <span className={styles.cell}>
      <button type="button" onClick={onPress} className={styles.button}>
        {children}
      </button>
    </span>
  );
}
