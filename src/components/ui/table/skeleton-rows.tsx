import styles from "./skeleton-rows.module.css";

const ROWS = 8;

/** Where the rows of a table will be. */
export function SkeletonRows() {
  return Array.from({ length: ROWS }, (_, index) => (
    <div key={index} className={styles.row}>
      <div className={`${styles.bar} ${styles.name}`} />
      <div className={`${styles.bar} ${styles.badge}`} />
      <div className={`${styles.bar} ${styles.date}`} />
      <div className={`${styles.bar} ${styles.number}`} />
    </div>
  ));
}
