import { type ReactNode, useId } from "react";
import styles from "./section.module.css";

type SectionProps = {
  title: string;
  /** A button beside the title. */
  action?: ReactNode;
  children: ReactNode;
};

/** A card on the page of a shop. */
export function Section({ title, action, children }: SectionProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={styles.card}>
      <div className={styles.heading}>
        <h2 id={titleId} className={`lumio-text-title-m ${styles.title}`}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
