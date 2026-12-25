import { Button, Tooltip, TooltipTrigger } from "react-aria-components";
import styles from "./button.module.css";
import unavailableStyles from "./unavailable-button.module.css";

type UnavailableButtonProps = {
  /** Says in a tooltip why, and what to do instead. */
  reason: string;
  children: string;
};

/**
 * A small secondary button that does nothing for this person. It keeps the
 * focus, unlike a disabled one, so the keyboard reaches the reason too.
 */
export function UnavailableButton({
  reason,
  children,
}: UnavailableButtonProps) {
  return (
    <TooltipTrigger delay={0} closeDelay={0}>
      <Button
        className={`lumio-text-label ${styles.button} ${styles.secondary} ${styles.small} ${unavailableStyles.button}`}
        render={(buttonProps) => <button {...buttonProps} aria-disabled />}
      >
        {children}
      </Button>
      <Tooltip
        placement="bottom end"
        offset={24}
        className={`lumio-text-body-m ${unavailableStyles.tooltip}`}
      >
        {reason}
      </Tooltip>
    </TooltipTrigger>
  );
}
