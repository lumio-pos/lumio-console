import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { Dialog } from "../../components/ui/dialog/dialog.tsx";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  createPlatformStaff,
  useListPlatformStaff,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformRole } from "../../lib/api/generated/model/index.valibot.ts";
import { StaffForm } from "./staff-form.tsx";
import { useTeamChange } from "./use-team-change.ts";
import { WHOLE_LIST } from "./whole-list.ts";

const messages = defineMessages({
  title: { id: "staff.invite.title", defaultMessage: "Undang staf" },
  description: {
    id: "staff.invite.description",
    defaultMessage:
      "Dia mengaktifkan akun sendiri lewat link yang berlaku 24 jam.",
  },
  submit: { id: "staff.invite.submit", defaultMessage: "Kirim undangan" },
});
// The API does not say whether the email arrived.
const doneMessage = defineMessage<{ name: string }>({
  id: "staff.invite.done",
  defaultMessage:
    "{name} sudah diundang. Kalau emailnya tidak sampai, kirim link baru.",
});

type InviteStaffDialogProps = {
  roles: PlatformRole[];
  onClose: () => void;
};

export function InviteStaffDialog({ roles, onClose }: InviteStaffDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  // The same for every try, so that a try after a lost answer invites nobody a
  // second time.
  const [id] = useState(() => crypto.randomUUID());
  // The list on the page can be only a part of the staff.
  const people = useListPlatformStaff(WHOLE_LIST);
  const { change, isPending, error } = useTeamChange({
    send: createPlatformStaff,
    onDone: ({ result }) => {
      showToast(intl.formatMessage(doneMessage, { name: result.name }));
      onClose();
    },
    onClose,
  });

  return (
    <Dialog
      title={intl.formatMessage(messages.title)}
      description={intl.formatMessage(messages.description)}
      isBusy={isPending}
      onClose={onClose}
    >
      <StaffForm
        roles={roles}
        people={people.data?.result}
        failure={error}
        isPending={isPending}
        onSubmit={(values) => change({ id, ...values })}
        onCancel={onClose}
      >
        <FormattedMessage {...messages.submit} />
      </StaffForm>
    </Dialog>
  );
}
