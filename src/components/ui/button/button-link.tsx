import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import type { ButtonProps } from "./button.tsx";
import { buttonClass } from "./button-class.ts";
import styles from "./button.module.css";

type ButtonAnchorProps = Pick<
  ButtonProps,
  "variant" | "size" | "icon" | "isFullWidth"
> &
  Omit<ComponentProps<"a">, "className" | "style">;

function ButtonAnchor({
  variant = "primary",
  size = "medium",
  icon,
  isFullWidth = false,
  children,
  ...anchorProps
}: ButtonAnchorProps) {
  return (
    <a
      {...anchorProps}
      // Firefox keeps :active, and so the pressed look, after a link is dragged.
      draggable={false}
      className={`${buttonClass(variant, size)} ${isFullWidth ? styles.fullWidth : ""}`}
    >
      {icon && (
        <span className={styles.icon} aria-hidden>
          {icon}
        </span>
      )}
      {children}
    </a>
  );
}

export const ButtonLink = createLink(ButtonAnchor);
