import type { ReactNode } from "react";
import styles from "./page.module.css";

type PageProps = { documentTitle: string; children: ReactNode };

/** The part of the shell that changes with the address. */
export function Page({ documentTitle, children }: PageProps) {
  return (
    // The skip link of the shell leads to this id.
    <main id="content" tabIndex={-1} className={styles.page}>
      <title>{documentTitle}</title>
      {children}
    </main>
  );
}

/** For a press on something that goes away, which would drop the focus. */
export function focusContent() {
  document.getElementById("content")?.focus({ preventScroll: true });
}
