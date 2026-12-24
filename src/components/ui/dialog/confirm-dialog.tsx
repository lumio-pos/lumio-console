import type { ReactNode } from "react";
import { defineMessage, FormattedMessage } from "react-intl";
import { Button } from "../button/button.tsx";
import { Dialog, DialogFooter } from "./dialog.tsx";

const cancelMessage = defineMessage({
  id: "ui.confirmDialog.cancel",
  defaultMessage: "Batal",
});

type ConfirmDialogProps = {
  title: string;
  confirmLabel: string;
  tone: "primary" | "danger";
  isPending: boolean;
  /** Says why the last try failed, between the text and the buttons. */
  failure: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
  /** What happens then. */
  children: ReactNode;
};

/** A question before something happens. */
export function ConfirmDialog({
  title,
  confirmLabel,
  tone,
  isPending,
  failure,
  onConfirm,
  onClose,
  children,
}: ConfirmDialogProps) {
  return (
    <Dialog
      size="small"
      role="alertdialog"
      title={title}
      description={children}
      isBusy={isPending}
      onClose={onClose}
    >
      {failure}
      <DialogFooter>
        <Button variant="secondary" isDisabled={isPending} onPress={onClose}>
          <FormattedMessage {...cancelMessage} />
        </Button>
        <Button variant={tone} isPending={isPending} onPress={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
