import type { ReactNode } from "react";
import styles from "./row-button.module.css";

type RowButtonProps = { onPress: () => void; children: ReactNode };

/** As RowLink, for a row that opens a drawer instead of a page. */
export function RowButton({ onPress, children }: RowButtonProps) {
  return (
    <span className={styles.cell}>
      <button
        type="button"
        onClick={(event) => {
          // Safari gives a button no focus after a click, and the drawer gives
          // the focus back to what had it.
          event.currentTarget.focus();
          onPress();
        }}
        className={styles.button}
      >
        {children}
      </button>
    </span>
  );
}
