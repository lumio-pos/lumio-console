import { XIcon } from "@phosphor-icons/react";
import { type ReactNode, useId } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { defineMessage, FormattedMessage } from "react-intl";
import { Button } from "../button/button.tsx";
import styles from "./drawer.module.css";

const closeMessage = defineMessage({
  id: "ui.drawer.close",
  defaultMessage: "Tutup",
});

type DrawerProps = {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

/**
 * Shows one row of the page at its right edge, to read and not to change, so a
 * press beside it closes it too. Open for as long as it is rendered.
 */
export function Drawer({ title, description, onClose, children }: DrawerProps) {
  const descriptionId = useId();
  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={onClose}
      // The button that opened it can be gone by now.
      restoreFocus={({ defaultTarget }) =>
        defaultTarget ?? document.getElementById("content")
      }
      className={styles.overlay}
    >
      <Modal className={styles.panel}>
        <AriaDialog
          aria-describedby={description ? descriptionId : undefined}
          className={styles.dialog}
        >
          <div className={styles.header}>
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
                  className={`lumio-text-body-m ${styles.description}`}
                >
                  {description}
                </p>
              )}
            </div>
            <div className={styles.close}>
              <Button
                variant="ghost"
                icon={<XIcon />}
                isIconOnly
                onPress={onClose}
              >
                <FormattedMessage {...closeMessage} />
              </Button>
            </div>
          </div>
          {/* Without the focus the keyboard cannot scroll a long text. */}
          <div
            role="group"
            aria-label={title}
            tabIndex={0}
            className={styles.body}
          >
            {children}
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
