import {
  CheckCircleIcon,
  InfoIcon,
  WarningCircleIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef } from "react";
import styles from "./status-banner.module.css";

const icons = {
  error: WarningCircleIcon,
  warning: WarningIcon,
  success: CheckCircleIcon,
  neutral: InfoIcon,
};

type StatusBannerProps = {
  tone: "error" | "warning" | "success" | "neutral";
  title?: string;
  id?: string;
  /** A button at its end. */
  action?: ReactNode;
  children: ReactNode;
};

export function StatusBanner({
  tone,
  title,
  id,
  action,
  children,
}: StatusBannerProps) {
  const Icon = icons[tone];
  const bannerRef = useRef<HTMLDivElement>(null);

  // On a short screen it can appear above the part of the page that is visible.
  useEffect(() => {
    bannerRef.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <div
      ref={bannerRef}
      role="alert"
      id={id}
      className={`${styles.banner} ${styles[tone]} ${action ? styles.withAction : ""}`}
    >
      <Icon className={styles.icon} aria-hidden />
      <div className={styles.text}>
        {title && <p className={`lumio-text-label ${styles.title}`}>{title}</p>}
        <div className="lumio-text-body-m">{children}</div>
      </div>
      {action}
    </div>
  );
}
