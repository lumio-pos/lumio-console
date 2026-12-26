import styles from "./button.module.css";
import type { ButtonProps } from "./button.tsx";

/** The look that every kind of button shares. */
export function buttonClass(
  variant: NonNullable<ButtonProps["variant"]>,
  size: NonNullable<ButtonProps["size"]>,
): string {
  return `lumio-text-label ${styles.button} ${styles[variant]} ${styles[size]}`;
}
