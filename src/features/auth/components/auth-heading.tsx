import { type ReactNode, useEffect, useRef } from "react";
import styles from "./auth-heading.module.css";

type AuthHeadingProps = {
  title: string;
  banner?: ReactNode;
  children: ReactNode;
};

export function AuthHeading({ title, banner, children }: AuthHeadingProps) {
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
        <p className={`lumio-text-body-l ${styles.intro}`}>{children}</p>
      </div>
      {banner}
    </div>
  );
}
