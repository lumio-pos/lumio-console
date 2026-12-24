import { defineMessage, defineMessages, useIntl } from "react-intl";
import { ConfirmDialog } from "../../components/ui/dialog/confirm-dialog.tsx";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import { deletePlatformStaff } from "../../lib/api/generated/endpoints.ts";
import type { PlatformStaff } from "../../lib/api/generated/model/index.valibot.ts";
import { firstName } from "./person.ts";
import { StaffFailure } from "./staff-failure.tsx";
import { useTeamChange } from "./use-team-change.ts";

const ownMessages = defineMessages({
  title: { id: "staff.remove.own.title", defaultMessage: "Hapus akunmu?" },
  loss: {
    id: "staff.remove.own.loss",
    defaultMessage:
      "Kamu langsung keluar dan tidak bisa masuk lagi. Namamu tetap ada di riwayat aktivitas.",
  },
});
const messages = defineMessages<{
  title: { name: string };
  loss: { name: string };
  lossOfLink: { name: string };
  done: { name: string };
}>({
  title: { id: "staff.remove.title", defaultMessage: "Hapus {name}?" },
  loss: {
    id: "staff.remove.loss",
    defaultMessage:
      "{name} langsung keluar dan tidak bisa masuk lagi. Namanya tetap ada di riwayat aktivitas.",
  },
  // The person can have finished the set-up since the list was read.
  lossOfLink: {
    id: "staff.remove.lossOfLink",
    defaultMessage:
      "{name} tidak bisa lagi mengaktifkan akunnya, dan langsung keluar kalau sudah masuk. Namanya tetap ada di riwayat aktivitas.",
  },
  done: { id: "staff.remove.done", defaultMessage: "{name} sudah dihapus" },
});
const confirmMessage = defineMessage({
  id: "staff.remove.confirm",
  defaultMessage: "Hapus staf",
});

type RemoveStaffDialogProps = {
  person: PlatformStaff;
  /** The person is the one who looks at the page. */
  isOwn: boolean;
  onClose: () => void;
};

export function RemoveStaffDialog({
  person,
  isOwn,
  onClose,
}: RemoveStaffDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const { change, isPending, error } = useTeamChange({
    send: deletePlatformStaff,
    onDone: () => {
      showToast(intl.formatMessage(messages.done, { name: person.name }));
      onClose();
    },
    onClose,
  });

  return (
    <ConfirmDialog
      title={
        isOwn
          ? intl.formatMessage(ownMessages.title)
          : intl.formatMessage(messages.title, { name: person.name })
      }
      confirmLabel={intl.formatMessage(confirmMessage)}
      tone="danger"
      isPending={isPending}
      failure={<StaffFailure error={error} action="remove" />}
      onConfirm={() => void change(person.id)}
      onClose={onClose}
    >
      {isOwn
        ? intl.formatMessage(ownMessages.loss)
        : intl.formatMessage(
            person.hasAccess ? messages.loss : messages.lossOfLink,
            { name: firstName(person) },
          )}
    </ConfirmDialog>
  );
}
