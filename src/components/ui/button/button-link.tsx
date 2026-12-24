import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import type { ButtonProps } from "./button.tsx";
import styles from "./button.module.css";

type ButtonAnchorProps = Pick<ButtonProps, "variant" | "isFullWidth"> &
  Omit<ComponentProps<"a">, "className" | "style">;

function ButtonAnchor({
  variant = "primary",
  isFullWidth = false,
  children,
  ...anchorProps
}: ButtonAnchorProps) {
  return (
    <a
      {...anchorProps}
      // Firefox keeps :active, and so the pressed look, after a link is dragged.
      draggable={false}
      className={`lumio-text-label ${styles.button} ${styles[variant]} ${styles.medium} ${isFullWidth ? styles.fullWidth : ""}`}
    >
      {children}
    </a>
  );
}

export const ButtonLink = createLink(ButtonAnchor);
