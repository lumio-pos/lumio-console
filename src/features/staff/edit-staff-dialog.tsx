import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { Dialog } from "../../components/ui/dialog/dialog.tsx";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import { updatePlatformStaff } from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformRole,
  PlatformStaff,
  PlatformStaffUpdate,
} from "../../lib/api/generated/model/index.valibot.ts";
import { ApiError } from "../../lib/api/request.ts";
import { lostPermissionNames } from "./roles/permissions.ts";
import { StaffForm, type StaffValues } from "./staff-form.tsx";
import { useTeamChange } from "./use-team-change.ts";

const messages = defineMessages({
  title: { id: "staff.edit.title", defaultMessage: "Ubah staf" },
  roleApplies: {
    id: "staff.edit.roleApplies",
    defaultMessage:
      "Peran baru langsung berlaku di halaman berikutnya yang dia buka.",
  },
  submit: { id: "staff.edit.submit", defaultMessage: "Simpan perubahan" },
});
const lossMessages = defineMessages<{
  own: { lost: string };
  other: { lost: string };
}>({
  own: {
    id: "staff.edit.loss.own",
    defaultMessage: "Kamu langsung tidak bisa lagi {lost}.",
  },
  other: {
    id: "staff.edit.loss.other",
    defaultMessage:
      "Dia tidak bisa lagi {lost}, mulai dari halaman berikutnya yang dia buka.",
  },
});
const doneMessage = defineMessage<{ name: string }>({
  id: "staff.edit.done",
  defaultMessage: "Data {name} sudah disimpan",
});

type EditStaffDialogProps = {
  person: PlatformStaff;
  /** The person is the one who looks at the page. */
  isOwn: boolean;
  roles: PlatformRole[];
  onClose: () => void;
};

export function EditStaffDialog({
  person,
  isOwn,
  roles,
  onClose,
}: EditStaffDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const { change, isPending, error, failed, lostTries } = useTeamChange({
    record: person,
    send: (data: PlatformStaffUpdate) => updatePlatformStaff(person.id, data),
    onDone: ({ result }) => {
      showToast(intl.formatMessage(doneMessage, { name: result.name }));
      onClose();
    },
    onClose,
  });

  /** Only what is new, so that it takes back no change of another Owner. */
  function onlyNew({ name, roleId }: StaffValues): PlatformStaffUpdate {
    // `person` is from before a lost try, which can have changed these.
    const isNameOpen = lostTries.some((lost) => lost.name !== undefined);
    const isRoleOpen = lostTries.some((lost) => lost.roleId !== undefined);
    return {
      name: name === person.name && !isNameOpen ? undefined : name,
      roleId: roleId === person.role.id && !isRoleOpen ? undefined : roleId,
    };
  }

  function describeRole(roleId: string): string | undefined {
    // The API has just refused this role, so nothing is lost.
    const isRefused = error instanceof ApiError && error.hasCode("E-700005");
    if (isRefused && roleId === failed?.roleId) return undefined;
    const from = roles.find(({ id }) => id === person.role.id);
    const to = roles.find(({ id }) => id === roleId);
    const lost = from && to ? lostPermissionNames(intl, from, to) : [];
    if (lost.length > 0) {
      return intl.formatMessage(lossMessages[isOwn ? "own" : "other"], {
        lost: intl.formatList(lost),
      });
    }
    return isOwn ? undefined : intl.formatMessage(messages.roleApplies);
  }

  return (
    <Dialog
      title={intl.formatMessage(messages.title)}
      isBusy={isPending}
      onClose={onClose}
    >
      <StaffForm
        person={person}
        roles={roles}
        describeRole={describeRole}
        failure={error}
        isPending={isPending}
        onSubmit={(values) => change(onlyNew(values))}
        onCancel={onClose}
      >
        <FormattedMessage {...messages.submit} />
      </StaffForm>
    </Dialog>
  );
}
