import { PlusIcon } from "@phosphor-icons/react";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { LastPageRedirect } from "../../components/last-page-redirect.tsx";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { Page } from "../../components/layout/page.tsx";
import { RowCount, Toolbar } from "../../components/layout/toolbar.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { NothingFound } from "../../components/nothing-found.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { RowMenu } from "../../components/ui/menu/row-menu.tsx";
import { Select } from "../../components/ui/select/select.tsx";
import {
  useListPlatformRoles,
  useListPlatformStaff,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformStaff } from "../../lib/api/generated/model/index.valibot.ts";
import { keepRows, PAGE_SIZE } from "../../lib/paged-list.ts";
import { EditStaffDialog } from "./edit-staff-dialog.tsx";
import { InviteStaffDialog } from "./invite-staff-dialog.tsx";
import { NewLinkDialog } from "./new-link-dialog.tsx";
import { RemoveStaffDialog } from "./remove-staff-dialog.tsx";
import styles from "./staff-page.module.css";
import { StaffTable } from "./staff-table.tsx";
import { useNewLink } from "./use-new-link.ts";
import { WHOLE_LIST } from "./whole-list.ts";

const messages = defineMessages({
  documentTitle: {
    id: "staff.list.documentTitle",
    defaultMessage: "Staf · Lumio Console",
  },
  title: { id: "staff.list.title", defaultMessage: "Staf" },
  subtitle: {
    id: "staff.list.subtitle",
    defaultMessage: "Orang yang bisa masuk ke console ini.",
  },
  invite: { id: "staff.list.invite", defaultMessage: "Undang staf" },
  role: { id: "staff.list.role", defaultMessage: "Peran" },
  everyRole: { id: "staff.list.role.every", defaultMessage: "Semua peran" },
  chosenRole: {
    id: "staff.list.role.chosen",
    defaultMessage: "Peran terpilih",
  },
  failed: {
    id: "staff.list.failed",
    defaultMessage: "Daftar staf belum bisa dibuka",
  },
  notFoundTitle: {
    id: "staff.list.notFoundTitle",
    defaultMessage: "Belum ada staf dengan peran ini",
  },
  notFound: {
    id: "staff.list.notFound",
    defaultMessage: "Pilih peran lain, atau lihat semua staf.",
  },
  showAll: { id: "staff.list.showAll", defaultMessage: "Lihat semua staf" },
  edit: { id: "staff.list.edit", defaultMessage: "Ubah staf" },
  sendLink: { id: "staff.list.sendLink", defaultMessage: "Kirim link baru" },
  remove: { id: "staff.list.remove", defaultMessage: "Hapus staf" },
});
const countMessage = defineMessage<{ total: number }>({
  id: "staff.list.count",
  defaultMessage: "{total, number} staf",
});

type OpenDialog =
  { kind: "invite" } | { kind: "edit" | "remove"; person: PlatformStaff };

const route = getRouteApi("/_signed-in/staff");

/** `ownId` is of the person who looks at the page. */
export function StaffPage({ ownId }: { ownId: string | undefined }) {
  const intl = useIntl();
  const { roleId, page } = route.useSearch();
  const navigate = route.useNavigate();
  const roles = useListPlatformRoles(WHOLE_LIST);
  const staff = useListPlatformStaff(
    { roleId, page, pageSize: PAGE_SIZE },
    { query: { placeholderData: keepRows } },
  );
  const newLink = useNewLink();
  // A dialog keeps its person, who can leave the list while it is open.
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setDialog(null);
  const allRoles = roles.data?.result ?? [];
  const total = staff.data?.meta.total ?? 0;
  const count = intl.formatMessage(countMessage, { total });
  const failed = intl.formatMessage(messages.failed);

  const roleOptions = [
    { value: "", name: intl.formatMessage(messages.everyRole) },
    ...allRoles.map(({ id, name }) => ({ value: id, name })),
  ];
  // Not read yet, or deleted since the address was made.
  if (roleId && !allRoles.some(({ id }) => id === roleId)) {
    roleOptions.push({
      value: roleId,
      name: intl.formatMessage(messages.chosenRole),
    });
  }

  function showRole(next: string | undefined) {
    void navigate({
      search: { roleId: next },
      replace: true,
      resetScroll: false,
    });
  }

  function renderMenu(person: PlatformStaff) {
    return (
      <RowMenu
        name={person.name}
        isPending={newLink.pendingId === person.id}
        actions={[
          {
            id: "edit",
            label: intl.formatMessage(messages.edit),
            onAction: () => setDialog({ kind: "edit", person }),
          },
          {
            id: "sendLink",
            label: intl.formatMessage(messages.sendLink),
            onAction: () => void newLink.request(person),
          },
          {
            id: "remove",
            label: intl.formatMessage(messages.remove),
            onAction: () => setDialog({ kind: "remove", person }),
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
            isDisabled={!roles.data}
            onPress={() => setDialog({ kind: "invite" })}
          >
            <FormattedMessage {...messages.invite} />
          </Button>
        }
      />
      <Toolbar>
        <div className={styles.role}>
          <Select
            label={intl.formatMessage(messages.role)}
            options={roleOptions}
            value={roleId ?? ""}
            onChange={(value) => showRole(value || undefined)}
          />
        </div>
        <RowCount>{staff.data && count}</RowCount>
      </Toolbar>
      <LoadedContent
        query={roles}
        failureTitle={failed}
        pending={<StaffTable />}
      >
        {() => (
          <LoadedContent
            query={staff}
            failureTitle={failed}
            pending={<StaffTable />}
          >
            {({ result }) => {
              if (result.length > 0) {
                return (
                  <StaffTable
                    staff={result}
                    ownId={ownId}
                    isOutdated={staff.isPlaceholderData}
                    pagination={{
                      page,
                      total,
                      count,
                      onPageChange: (next) =>
                        void navigate({
                          search: (last) => ({ ...last, page: next }),
                        }),
                    }}
                    renderMenu={renderMenu}
                  />
                );
              }
              if (total > 0) return <LastPageRedirect total={total} />;
              return (
                <NothingFound
                  title={intl.formatMessage(messages.notFoundTitle)}
                  actionLabel={intl.formatMessage(messages.showAll)}
                  onReset={() => showRole(undefined)}
                >
                  <FormattedMessage {...messages.notFound} />
                </NothingFound>
              );
            }}
          </LoadedContent>
        )}
      </LoadedContent>
      {dialog?.kind === "invite" && (
        <InviteStaffDialog roles={allRoles} onClose={closeDialog} />
      )}
      {dialog?.kind === "edit" && (
        <EditStaffDialog
          person={dialog.person}
          isOwn={dialog.person.id === ownId}
          roles={allRoles}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "remove" && (
        <RemoveStaffDialog
          person={dialog.person}
          isOwn={dialog.person.id === ownId}
          onClose={closeDialog}
        />
      )}
      {newLink.question && (
        <NewLinkDialog
          {...newLink.question}
          isOwn={newLink.question.person.id === ownId}
          isPending={newLink.pendingId !== undefined}
          error={newLink.error}
          isUnknown={newLink.isUnknown}
          onConfirm={newLink.confirm}
          onClose={newLink.close}
        />
      )}
    </Page>
  );
}
