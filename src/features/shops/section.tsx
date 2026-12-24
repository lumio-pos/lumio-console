import { type ReactNode, useId } from "react";
import styles from "./section.module.css";

type SectionProps = { title: string; children: ReactNode };

/** A card on the page of a shop. */
export function Section({ title, children }: SectionProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={styles.card}>
      <h2 id={titleId} className={`lumio-text-title-m ${styles.title}`}>
        {title}
      </h2>
      {children}
    </section>
  );
}
