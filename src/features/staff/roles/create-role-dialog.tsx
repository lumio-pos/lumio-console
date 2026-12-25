import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { Dialog } from "../../../components/ui/dialog/dialog.tsx";
import { useToast } from "../../../components/ui/toast/use-toast.ts";
import { createPlatformRole } from "../../../lib/api/generated/endpoints.ts";
import type { PlatformRole } from "../../../lib/api/generated/model/index.valibot.ts";
import { useTeamChange } from "../use-team-change.ts";
import { RoleForm } from "./role-form.tsx";

const messages = defineMessages({
  title: { id: "staff.role.create.title", defaultMessage: "Buat peran" },
  description: {
    id: "staff.role.create.description",
    defaultMessage:
      "Semua peran bisa melihat toko. Mengelola staf dan peran hanya bisa dilakukan Owner.",
  },
  submit: { id: "staff.role.create.submit", defaultMessage: "Buat peran" },
});
const doneMessage = defineMessage<{ name: string }>({
  id: "staff.role.create.done",
  defaultMessage: "Peran {name} sudah dibuat",
});

type CreateRoleDialogProps = {
  roles: PlatformRole[];
  onClose: () => void;
};

export function CreateRoleDialog({ roles, onClose }: CreateRoleDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  // The same for every try, so that a try after a lost answer makes no second
  // role.
  const [id] = useState(() => crypto.randomUUID());
  const { change, isPending, error } = useTeamChange({
    send: createPlatformRole,
    onDone: ({ result }) => {
      showToast(intl.formatMessage(doneMessage, { name: result.name }));
      onClose();
    },
    onClose,
  });

  return (
    <Dialog
      size="large"
      title={intl.formatMessage(messages.title)}
      description={intl.formatMessage(messages.description)}
      isBusy={isPending}
      onClose={onClose}
    >
      <RoleForm
        roles={roles}
        failure={error}
        isPending={isPending}
        onSubmit={(values) => change({ id, ...values })}
        onCancel={onClose}
      >
        <FormattedMessage {...messages.submit} />
      </RoleForm>
    </Dialog>
  );
}
