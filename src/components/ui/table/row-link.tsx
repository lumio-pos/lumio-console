import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import styles from "./table.module.css";

type RowAnchorProps = Omit<ComponentProps<"a">, "className" | "style">;

function RowAnchor({ children, ...anchorProps }: RowAnchorProps) {
  return (
    <a {...anchorProps} className={styles.rowLink}>
      {children}
    </a>
  );
}

/** A link in a cell of a Table that is also followed by a click on its row. */
export const RowLink = createLink(RowAnchor);
