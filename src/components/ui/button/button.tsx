import { CircleNotchIcon } from "@phosphor-icons/react";
import { type MouseEvent, type ReactNode, useState } from "react";
import { Button as RacButton, VisuallyHidden } from "react-aria-components";
import { defineMessages, useIntl } from "react-intl";
import { buttonClass } from "./button-class.ts";
import styles from "./button.module.css";

const messages = defineMessages({
  pending: { id: "ui.button.pending", defaultMessage: "Memuat" },
});

export type ButtonProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "medium" | "small";
  isFullWidth?: boolean;
  icon?: ReactNode;
  /** Shows the icon alone. The label stays as the spoken name. */
  isIconOnly?: boolean;
  isPending?: boolean;
  isDisabled?: boolean;
  children: ReactNode;
} & (
  | {
      type?: "button";
      onPress?: () => void;
      /** In place of onPress where the click count matters. A key counts as 0. */
      onClick?: (event: MouseEvent) => void;
    }
  // A press runs before the submit. One that turns pending on would cancel the
  // submit, so the form does its work in onSubmit.
  | { type: "submit"; onPress?: undefined; onClick?: undefined }
);

export function Button({
  variant = "primary",
  size = "medium",
  isFullWidth = false,
  icon,
  isIconOnly = false,
  isPending = false,
  isDisabled,
  type,
  onPress,
  onClick,
  children,
}: ButtonProps) {
  const intl = useIntl();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <>
      <RacButton
        type={type}
        isPending={isPending}
        isDisabled={isDisabled}
        onPress={onPress}
        onClick={onClick}
        onFocusChange={setIsFocused}
        className={`${buttonClass(variant, size)} ${isFullWidth ? styles.fullWidth : ""} ${isIconOnly ? styles.iconOnly : ""}`}
      >
        {isPending ? (
          <span className={`${styles.icon} ${styles.spinner}`}>
            <CircleNotchIcon
              role="img"
              aria-label={intl.formatMessage(messages.pending)}
            />
          </span>
        ) : (
          icon && (
            <span className={styles.icon} aria-hidden>
              {icon}
            </span>
          )
        )}
        {isIconOnly ? (
          <VisuallyHidden>{children}</VisuallyHidden>
        ) : (
          <span>{children}</span>
        )}
      </RacButton>
      {type === "submit" && (
        <>
          {/* React Aria announces pending only while the button has the focus.
              After Enter in a field the focus is still in that field. */}
          <VisuallyHidden role="status">
            {isPending && !isFocused && intl.formatMessage(messages.pending)}
          </VisuallyHidden>
          {/* React Aria turns a pending submit button into a plain one. A form
              with one field and no submit button still submits on Enter, and a
              disabled submit button is what stops the browser from doing that. */}
          {isPending && <button type="submit" disabled hidden />}
        </>
      )}
    </>
  );
}
