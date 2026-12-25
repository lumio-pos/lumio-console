import { useState } from "react";
import { VisuallyHidden } from "react-aria-components";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { Avatar } from "../../../components/ui/avatar/avatar.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { ConfirmDialog } from "../../../components/ui/dialog/confirm-dialog.tsx";
import { Dialog, DialogFooter } from "../../../components/ui/dialog/dialog.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { useToast } from "../../../components/ui/toast/use-toast.ts";
import {
  deletePlatformRole,
  useListPlatformStaff,
} from "../../../lib/api/generated/endpoints.ts";
import type {
  PlatformRole,
  PlatformStaff,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { isError } from "../../../lib/api/request.ts";
import { EditStaffDialog } from "../edit-staff-dialog.tsx";
import { useTeamChange } from "../use-team-change.ts";
import { WHOLE_LIST } from "../whole-list.ts";
import styles from "./delete-role-dialog.module.css";

const messages = defineMessages({
  loss: {
    id: "staff.role.delete.loss",
    defaultMessage:
      "Belum ada staf yang memakai peran ini. Peran yang sudah dihapus tidak bisa dikembalikan.",
  },
  confirm: { id: "staff.role.delete.confirm", defaultMessage: "Hapus peran" },
  inUse: {
    id: "staff.role.delete.inUse",
    defaultMessage:
      "Peran ini baru saja dipakai staf lain, jadi belum terhapus.",
  },
  inUseNext: {
    id: "staff.role.delete.inUse.next",
    defaultMessage:
      "Ganti dulu peran mereka. Setelah itu peran ini bisa dihapus.",
  },
  free: {
    id: "staff.role.delete.free",
    defaultMessage: "Pilih Hapus peran sekali lagi untuk menghapusnya.",
  },
  changeRole: {
    id: "staff.role.delete.changeRole",
    defaultMessage: "Ubah peran",
  },
  close: { id: "staff.role.delete.close", defaultMessage: "Tutup" },
});
const titleMessages = defineMessages<{
  question: { name: string };
  free: { name: string };
  done: { name: string };
}>({
  question: {
    id: "staff.role.delete.title",
    defaultMessage: "Hapus peran {name}?",
  },
  free: {
    id: "staff.role.delete.free.title",
    defaultMessage: "{name} sudah tidak dipakai staf",
  },
  done: {
    id: "staff.role.delete.done",
    defaultMessage: "Peran {name} sudah dihapus",
  },
});
const inUseTitleMessage = defineMessage<{ name: string; count: number }>({
  id: "staff.role.delete.inUse.title",
  defaultMessage: "{name} masih dipakai {count, number} staf",
});

type DeleteRoleDialogProps = {
  role: PlatformRole;
  /** Who has the role, as far as the page knows. */
  people: PlatformStaff[];
  roles: PlatformRole[];
  /** Of the person who looks at the page. */
  ownId: string | undefined;
  onClose: () => void;
};

/** Asks first, or shows who still has the role. */
export function DeleteRoleDialog({
  role: { id, name },
  people: knownPeople,
  roles,
  ownId,
  onClose,
}: DeleteRoleDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const [isRefused, setIsRefused] = useState(false);
  const holders = useListPlatformStaff(
    { ...WHOLE_LIST, roleId: id },
    // Not kept for the next dialog, which would show it although it is old.
    { query: { enabled: isRefused, gcTime: 0 } },
  );
  // The record of the page where it has one: the lost tries of a change belong to
  // it, and it outlives this dialog.
  const people =
    holders.data?.result.map(
      (holder) => knownPeople.find((known) => known.id === holder.id) ?? holder,
    ) ?? knownPeople;
  // Then it asks nothing by itself any more: the red button would appear under
  // the pointer when the last person leaves the list.
  const [wasInUse, setWasInUse] = useState(false);
  if (people.length > 0 && !wasInUse) setWasInUse(true);
  const [edited, setEdited] = useState<PlatformStaff | null>(null);
  const { change, isPending, error, reset } = useTeamChange({
    send: deletePlatformRole,
    onDone: () => {
      showToast(intl.formatMessage(titleMessages.done, { name }));
      onClose();
    },
    onClose,
  });

  const isInUse = isError(error, "E-700009");

  async function confirm() {
    if (isError(await change(id), "E-700009")) setIsRefused(true);
  }

  if (edited) {
    return (
      <EditStaffDialog
        person={edited}
        isOwn={edited.id === ownId}
        roles={roles}
        onClose={() => setEdited(null)}
      />
    );
  }
  if (wasInUse) {
    const isFree = people.length === 0;
    return (
      <Dialog
        title={
          isFree
            ? intl.formatMessage(titleMessages.free, { name })
            : intl.formatMessage(inUseTitleMessage, {
                name,
                count: people.length,
              })
        }
        description={intl.formatMessage(
          isFree ? messages.free : messages.inUseNext,
        )}
        onClose={onClose}
      >
        <ul className={styles.people}>
          {people.map((person) => (
            <li key={person.id} className={styles.person}>
              <Avatar name={person.name} />
              <div className={styles.text}>
                <div className={`lumio-text-body-m ${styles.name}`}>
                  {person.name}
                </div>
                <div className={`lumio-text-caption ${styles.email}`}>
                  {person.email}
                </div>
              </div>
              <Button
                variant="secondary"
                size="small"
                onPress={() => {
                  reset();
                  setEdited(person);
                }}
              >
                <FormattedMessage {...messages.changeRole} />
                <VisuallyHidden elementType="span">
                  {" "}
                  {person.name}
                </VisuallyHidden>
              </Button>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="secondary" onPress={onClose}>
            <FormattedMessage {...messages.close} />
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }
  return (
    <ConfirmDialog
      title={intl.formatMessage(titleMessages.question, { name })}
      confirmLabel={intl.formatMessage(messages.confirm)}
      tone="danger"
      isPending={isPending}
      failure={
        // Until the list of the staff is there, which shows who it is.
        isInUse ? (
          <>
            <StatusBanner tone="error">
              <FormattedMessage {...messages.inUse} />
            </StatusBanner>
            <FailureBanner error={holders.error} />
          </>
        ) : (
          <FailureBanner error={error} />
        )
      }
      onConfirm={() => void confirm()}
      onClose={onClose}
    >
      <FormattedMessage {...(isInUse ? messages.inUseNext : messages.loss)} />
    </ConfirmDialog>
  );
}
