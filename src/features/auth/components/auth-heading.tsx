import { type ReactNode, useEffect, useRef } from "react";
import styles from "./auth-heading.module.css";

type AuthHeadingProps = {
  title: string;
  introId?: string;
  banner?: ReactNode;
  children: ReactNode;
};

export function AuthHeading({
  title,
  introId,
  banner,
  children,
}: AuthHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (document.activeElement === document.body) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <div className={styles.heading}>
      <div className={styles.text}>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className={`lumio-text-headline ${styles.title}`}
        >
          {title}
        </h1>
        <p id={introId} className={`lumio-text-body-m ${styles.intro}`}>
          {children}
        </p>
      </div>
      {banner}
    </div>
  );
}
