import {
  CheckCircleIcon,
  WarningIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import styles from "./badge.module.css";

const icons = {
  neutral: null,
  success: CheckCircleIcon,
  warning: WarningIcon,
  error: XCircleIcon,
};

type BadgeProps = {
  tone: "neutral" | "success" | "warning" | "error";
  children: ReactNode;
};

/** A state in one or two words. */
export function Badge({ tone, children }: BadgeProps) {
  const Icon = icons[tone];
  return (
    <span className={`lumio-text-caption ${styles.badge} ${styles[tone]}`}>
      {Icon && <Icon aria-hidden className={styles.icon} />}
      {children}
    </span>
  );
}
