import { useRef, useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { Dialog } from "../../../components/ui/dialog/dialog.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { useToast } from "../../../components/ui/toast/use-toast.ts";
import { listPlatformRoles } from "../../../lib/api/generated/endpoints.ts";
import type {
  PlatformRole,
  PlatformRoleUpdate,
  PlatformStaff,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { ApiError } from "../../../lib/api/request.ts";
import { useTeamChange } from "../use-team-change.ts";
import { WHOLE_LIST } from "../whole-list.ts";
import { RoleForm, type RoleValues } from "./role-form.tsx";
import { isRoleOutdated, saveRole } from "./save-role.ts";

const messages = defineMessages({
  title: { id: "staff.role.edit.title", defaultMessage: "Ubah peran" },
  unused: {
    id: "staff.role.edit.unused",
    defaultMessage: "Belum ada staf yang memakai peran ini.",
  },
  outdated: {
    id: "staff.role.edit.outdated",
    defaultMessage:
      "Izin peran ini baru saja diubah Owner lain, jadi perubahanmu belum disimpan. Ini izin yang sekarang.",
  },
  submit: { id: "staff.role.edit.submit", defaultMessage: "Simpan perubahan" },
});
const appliesMessage = defineMessage<{ count: number; names: string }>({
  id: "staff.role.edit.applies",
  defaultMessage: "Langsung berlaku untuk {count, number} staf: {names}.",
});
const doneMessage = defineMessage<{ name: string }>({
  id: "staff.role.edit.done",
  defaultMessage: "Peran {name} sudah disimpan",
});

type EditRoleDialogProps = {
  role: PlatformRole;
  /** Who has the role. */
  people: PlatformStaff[];
  roles: PlatformRole[];
  onClose: () => void;
};

export function EditRoleDialog({
  role,
  people,
  roles,
  onClose,
}: EditRoleDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const [outdated, setOutdated] = useState<{
    by: PlatformRole;
    typedName: string;
    /** How often the dialog has asked again. */
    count: number;
  } | null>(null);
  const known = outdated?.by ?? role;
  const shownPermissions = useRef(role.permissions);
  const { change, isPending, error, lostTries } = useTeamChange({
    record: role,
    // The permissions go out as a whole list, which would give back what
    // another Owner has just taken away.
    check: async (
      data: PlatformRoleUpdate,
    ): Promise<{ role: PlatformRole; isSaved: boolean } | undefined> => {
      if (!data.permissions) return undefined;
      const now = await readRole(role.id);
      // After a lost try this can be the list of that try, which the person
      // knows too.
      shownPermissions.current = now?.permissions ?? known.permissions;
      if (!now) return undefined;
      const isExpected = [known, ...lostTries].some(({ permissions }) =>
        hasSame(now.permissions, permissions),
      );
      return isExpected ? undefined : { role: now, isSaved: false };
    },
    send: async (data) => {
      const { result } = await saveRole(
        role.id,
        data.permissions
          ? { ...data, shownPermissions: shownPermissions.current }
          : data,
      );
      return { role: result, isSaved: true };
    },
    // Another Owner was faster, between the check and the save.
    onFailure: async (failure) => {
      if (!isRoleOutdated(failure)) return undefined;
      const now = await readRole(role.id);
      if (now) return { role: now, isSaved: false };
      throw new ApiError(404, [
        { code: "E-700007", field: "_root", message: "The role is gone." },
      ]);
    },
    onDone: ({ role: now, isSaved }, { name }) => {
      if (!isSaved) {
        setOutdated((last) => ({
          by: now,
          typedName: name ?? now.name,
          count: (last?.count ?? 0) + 1,
        }));
        return;
      }
      showToast(intl.formatMessage(doneMessage, { name: now.name }));
      onClose();
    },
    onClose,
  });

  /** So that it takes back no change of another Owner. */
  function onlyNew({ name, permissions }: RoleValues): PlatformRoleUpdate {
    // `known` is from before a lost try, which can have changed these.
    const isNameOpen = lostTries.some((lost) => lost.name !== undefined);
    const isListOpen = lostTries.some((lost) => lost.permissions !== undefined);
    return {
      name: name === known.name && !isNameOpen ? undefined : name,
      permissions:
        hasSame(permissions, known.permissions) && !isListOpen
          ? undefined
          : permissions,
    };
  }

  return (
    <Dialog
      size="large"
      title={intl.formatMessage(messages.title)}
      description={
        people.length > 0
          ? intl.formatMessage(appliesMessage, {
              count: people.length,
              names: intl.formatList(people.map(({ name }) => name)),
            })
          : intl.formatMessage(messages.unused)
      }
      isBusy={isPending}
      onClose={onClose}
    >
      {outdated && !isPending && !error && (
        <StatusBanner tone="warning">
          <FormattedMessage {...messages.outdated} />
        </StatusBanner>
      )}
      <RoleForm
        // Starts again from the permissions that the role has now, also when
        // they are the ones from before.
        key={outdated?.count ?? 0}
        role={{ ...known, name: outdated?.typedName ?? known.name }}
        roles={roles}
        failure={error}
        isPending={isPending}
        onSubmit={(values) => change(onlyNew(values))}
        onCancel={onClose}
      >
        <FormattedMessage {...messages.submit} />
      </RoleForm>
    </Dialog>
  );
}

async function readRole(roleId: string): Promise<PlatformRole | undefined> {
  const { result } = await listPlatformRoles(WHOLE_LIST);
  return result.find(({ id }) => id === roleId);
}

function hasSame(
  some: PlatformRole["permissions"],
  others: PlatformRoleUpdate["permissions"],
): boolean {
  return (
    some.length === others?.length &&
    some.every((permission) => others.includes(permission))
  );
}
