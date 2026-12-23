import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import styles from "./button.module.css";

type ButtonAnchorProps = Omit<ComponentProps<"a">, "className" | "style">;

function ButtonAnchor({ children, ...anchorProps }: ButtonAnchorProps) {
  return (
    <a
      {...anchorProps}
      // Firefox keeps :active, and so the pressed look, after a link is dragged.
      draggable={false}
      className={`lumio-text-label ${styles.button} ${styles.primary} ${styles.medium}`}
    >
      {children}
    </a>
  );
}

export const ButtonLink = createLink(ButtonAnchor);
