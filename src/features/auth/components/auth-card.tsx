import type { ReactNode } from "react";
import styles from "./auth-layout.module.css";

type AuthCardProps = {
  banner?: ReactNode;
  children: ReactNode;
};

/** Everything of a page but its heading, which stands above the card. */
export function AuthCard({ banner, children }: AuthCardProps) {
  return (
    <div className={styles.card}>
      {banner}
      {children}
    </div>
  );
}
