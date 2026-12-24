import { type ReactNode, useEffect, useId, useRef } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import styles from "./dialog.module.css";

type DialogProps = {
  title: string;
  description?: ReactNode;
  /**
   * 400, 480 or 520 px wide. A small one asks a question, in larger text and
   * with buttons of the same width.
   */
  size?: "small" | "medium" | "large";
  /** An `alertdialog` asks before something happens. */
  role?: "dialog" | "alertdialog";
  /** Keeps it open, for the time that a request is being sent. */
  isBusy?: boolean;
  onClose: () => void;
  /** The content, or one form with it. A DialogFooter comes last. */
  children: ReactNode;
};

/** Open for as long as it is rendered. */
export function Dialog({
  title,
  description,
  size = "medium",
  role = "dialog",
  isBusy = false,
  onClose,
  children,
}: DialogProps) {
  const descriptionId = useId();
  const dialogRef = useRef<HTMLElement>(null);

  // Another title stands for other content, and the button that led to it can
  // be gone with the focus. On the dialog a screen reader reads the new title.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog?.contains(document.activeElement)) dialog?.focus();
  }, [title]);

  return (
    <ModalOverlay
      isOpen
      onOpenChange={onClose}
      isKeyboardDismissDisabled={isBusy}
      // The button that opened it can be gone by now.
      restoreFocus={({ defaultTarget }) =>
        defaultTarget ?? document.getElementById("content")
      }
      className={styles.overlay}
    >
      <Modal className={`${styles.modal} ${styles[size]}`}>
        <AriaDialog
          ref={dialogRef}
          role={role}
          aria-describedby={description ? descriptionId : undefined}
          className={styles.dialog}
        >
          <div className={styles.heading}>
            <Heading
              slot="title"
              className={`lumio-text-title-l ${styles.title}`}
            >
              {title}
            </Heading>
            {description && (
              <p
                id={descriptionId}
                className={`${size === "small" ? "lumio-text-body-l" : "lumio-text-body-m"} ${styles.description}`}
              >
                {description}
              </p>
            )}
          </div>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/** The buttons of a dialog. The one that goes on comes last. */
export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}
