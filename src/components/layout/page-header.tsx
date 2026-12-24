import type { ReactNode } from "react";
import styles from "./page-header.module.css";
import { useFocusOnArrival } from "./use-focus-on-arrival.ts";

type PageHeaderProps = {
  /** The link to the page above this one. */
  back?: ReactNode;
  title: string;
  /** A state beside the title. */
  badge?: ReactNode;
  subtitle?: ReactNode;
  /** The button for what a person can do on this page. */
  action?: ReactNode;
};

export function PageHeader({
  back,
  title,
  badge,
  subtitle,
  action,
}: PageHeaderProps) {
  const titleRef = useFocusOnArrival();
  return (
    <div>
      {back && <div className={styles.back}>{back}</div>}
      <div className={styles.header}>
        <div className={styles.text}>
          <div className={styles.titleRow}>
            <h1
              ref={titleRef}
              tabIndex={-1}
              className={`lumio-text-headline ${styles.title}`}
            >
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && (
            <p className={`lumio-text-body-m ${styles.subtitle}`}>{subtitle}</p>
          )}
        </div>
        {action}
      </div>
    </div>
  );
}
