import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { PageHeader } from "../../../components/layout/page-header.tsx";
import { Page } from "../../../components/layout/page.tsx";
import { RowCount, Toolbar } from "../../../components/layout/toolbar.tsx";
import { LoadedContent } from "../../../components/loaded-content.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { RowMenu } from "../../../components/ui/menu/row-menu.tsx";
import {
  useListPlatformRoles,
  useListPlatformStaff,
} from "../../../lib/api/generated/endpoints.ts";
import type { PlatformRole } from "../../../lib/api/generated/model/index.valibot.ts";
import { WHOLE_LIST } from "../whole-list.ts";
import { CreateRoleDialog } from "./create-role-dialog.tsx";
import { DeleteRoleDialog } from "./delete-role-dialog.tsx";
import { EditRoleDialog } from "./edit-role-dialog.tsx";
import styles from "./roles-page.module.css";
import { RolesTable } from "./roles-table.tsx";

const messages = defineMessages({
  documentTitle: {
    id: "staff.role.list.documentTitle",
    defaultMessage: "Peran · Lumio Console",
  },
  title: { id: "staff.role.list.title", defaultMessage: "Peran" },
  subtitle: {
    id: "staff.role.list.subtitle",
    defaultMessage: "Atur apa yang boleh dilakukan staf di console.",
  },
  create: { id: "staff.role.list.create", defaultMessage: "Buat peran" },
  everyRole: {
    id: "staff.role.list.everyRole",
    defaultMessage:
      "Semua staf bisa melihat toko, outlet, dan status langganan. Peran memberi izin tambahan.",
  },
  failed: {
    id: "staff.role.list.failed",
    defaultMessage: "Daftar peran belum bisa dibuka",
  },
  edit: { id: "staff.role.list.edit", defaultMessage: "Ubah peran" },
  delete: { id: "staff.role.list.delete", defaultMessage: "Hapus peran" },
});
const countMessage = defineMessage<{ total: number }>({
  id: "staff.role.list.count",
  defaultMessage: "{total, number} peran",
});

type OpenDialog =
  { kind: "create" } | { kind: "edit" | "delete"; role: PlatformRole };

/** `ownId` is of the person who looks at the page. */
export function RolesPage({ ownId }: { ownId: string | undefined }) {
  const intl = useIntl();
  const roles = useListPlatformRoles(WHOLE_LIST);
  // The API gives no count of the people with a role.
  const staff = useListPlatformStaff(WHOLE_LIST);
  const allRoles = roles.data?.result ?? [];
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setDialog(null);
  const failed = intl.formatMessage(messages.failed);

  function peopleWith({ id }: PlatformRole) {
    return staff.data?.result.filter(({ role }) => role.id === id) ?? [];
  }

  function renderMenu(role: PlatformRole) {
    return (
      <RowMenu
        name={role.name}
        actions={[
          {
            id: "edit",
            label: intl.formatMessage(messages.edit),
            onAction: () => setDialog({ kind: "edit", role }),
          },
          {
            id: "delete",
            label: intl.formatMessage(messages.delete),
            onAction: () => setDialog({ kind: "delete", role }),
          },
        ]}
      />
    );
  }

  return (
    <Page documentTitle={intl.formatMessage(messages.documentTitle)}>
      <PageHeader
        title={intl.formatMessage(messages.title)}
        subtitle={intl.formatMessage(messages.subtitle)}
        action={
          <Button
            icon={<PlusIcon />}
            onPress={() => setDialog({ kind: "create" })}
          >
            <FormattedMessage {...messages.create} />
          </Button>
        }
      />
      <Toolbar>
        <p className={`lumio-text-body-m ${styles.everyRole}`}>
          <FormattedMessage {...messages.everyRole} />
        </p>
        <RowCount>
          {roles.data &&
            intl.formatMessage(countMessage, {
              total: roles.data.meta.total ?? roles.data.result.length,
            })}
        </RowCount>
      </Toolbar>
      <LoadedContent
        query={roles}
        failureTitle={failed}
        pending={<RolesTable />}
      >
        {({ result }) => (
          <LoadedContent
            query={staff}
            failureTitle={failed}
            pending={<RolesTable />}
          >
            {() => (
              <RolesTable
                roles={result}
                peopleWith={peopleWith}
                renderMenu={renderMenu}
              />
            )}
          </LoadedContent>
        )}
      </LoadedContent>
      {dialog?.kind === "create" && (
        <CreateRoleDialog roles={allRoles} onClose={closeDialog} />
      )}
      {dialog?.kind === "edit" && (
        <EditRoleDialog
          role={dialog.role}
          people={peopleWith(dialog.role)}
          roles={allRoles}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteRoleDialog
          role={dialog.role}
          people={peopleWith(dialog.role)}
          roles={allRoles}
          ownId={ownId}
          onClose={closeDialog}
        />
      )}
    </Page>
  );
}
