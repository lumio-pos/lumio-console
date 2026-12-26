import { PlusIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  defineMessages,
  FormattedDate,
  FormattedMessage,
  useIntl,
} from "react-intl";
import profileLocked from "../../../assets/status-profile-locked.svg";
import { PageHeader } from "../../../components/layout/page-header.tsx";
import { Page } from "../../../components/layout/page.tsx";
import { StateCard } from "../../../components/layout/state-card.tsx";
import { LoadedContent } from "../../../components/loaded-content.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { UnavailableButton } from "../../../components/ui/button/unavailable-button.tsx";
import { RowMenu } from "../../../components/ui/menu/row-menu.tsx";
import { Table } from "../../../components/ui/table/table.tsx";
import {
  getListPlatformPasskeysQueryKey,
  useListPlatformPasskeys,
} from "../../../lib/api/generated/endpoints.ts";
import type { PlatformPasskey } from "../../../lib/api/generated/model/index.valibot.ts";
import { AddPasskeyDialog } from "./add-passkey-dialog.tsx";
import { canUsePasskeys } from "./credential.ts";
import { fullMessage, MOST_PASSKEYS } from "./limit.ts";
import styles from "./passkeys-page.module.css";
import { RemovePasskeyDialog } from "./remove-passkey-dialog.tsx";
import { SignInAgainDialog } from "./sign-in-again-dialog.tsx";

const messages = defineMessages({
  documentTitle: {
    id: "passkeys.documentTitle",
    defaultMessage: "Passkey · Lumio Console",
  },
  title: { id: "passkeys.title", defaultMessage: "Passkey" },
  subtitle: {
    id: "passkeys.subtitle",
    defaultMessage:
      "Masuk tanpa kode, dengan sidik jari, wajah, atau PIN perangkatmu.",
  },
  add: { id: "passkeys.add", defaultMessage: "Tambah passkey" },
  unsupported: {
    id: "passkeys.unsupported",
    defaultMessage:
      "Browser ini tidak bisa membuat passkey. Buka Console di browser lain.",
  },
  failed: {
    id: "passkeys.failed",
    defaultMessage: "Daftar passkey belum bisa dibuka",
  },
  emptyTitle: {
    id: "passkeys.emptyTitle",
    defaultMessage: "Belum ada passkey",
  },
  empty: {
    id: "passkeys.empty",
    defaultMessage:
      "Dengan passkey kamu tetap bisa masuk saat email tidak sampai.",
  },
  name: { id: "passkeys.name", defaultMessage: "Nama" },
  createdAt: { id: "passkeys.createdAt", defaultMessage: "Dibuat" },
  remove: { id: "passkeys.remove", defaultMessage: "Hapus passkey" },
});

type OpenDialog =
  | { kind: "add" | "sign-in-again" }
  | { kind: "remove"; passkey: PlatformPasskey };

/** The passkeys of the person who looks at the page. */
export function PasskeysPage() {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const passkeys = useListPlatformPasskeys();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const count = passkeys.data?.result.length ?? 0;

  const dialogProps = {
    onAnswer: () =>
      void queryClient.invalidateQueries({
        queryKey: getListPlatformPasskeysQueryKey(),
      }),
    onSessionTooOld: () => setDialog({ kind: "sign-in-again" }),
    onClose: () => setDialog(null),
  };

  function renderAdd() {
    const add = intl.formatMessage(messages.add);
    const obstacle = !canUsePasskeys()
      ? messages.unsupported
      : count >= MOST_PASSKEYS && fullMessage;
    return obstacle ? (
      <UnavailableButton reason={intl.formatMessage(obstacle)}>
        {add}
      </UnavailableButton>
    ) : (
      <Button
        icon={<PlusIcon />}
        isDisabled={!passkeys.data}
        onPress={() => setDialog({ kind: "add" })}
      >
        {add}
      </Button>
    );
  }

  return (
    <Page documentTitle={intl.formatMessage(messages.documentTitle)}>
      <PageHeader
        title={intl.formatMessage(messages.title)}
        subtitle={intl.formatMessage(messages.subtitle)}
        action={renderAdd()}
      />
      <LoadedContent
        query={passkeys}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<PasskeyTable />}
      >
        {({ result }) =>
          result.length > 0 ? (
            <PasskeyTable
              passkeys={result}
              onRemove={(passkey) => setDialog({ kind: "remove", passkey })}
            />
          ) : (
            <StateCard
              illustration={profileLocked}
              title={intl.formatMessage(messages.emptyTitle)}
              headingLevel={2}
            >
              <FormattedMessage {...messages.empty} />
            </StateCard>
          )
        }
      </LoadedContent>
      {dialog?.kind === "add" && <AddPasskeyDialog {...dialogProps} />}
      {dialog?.kind === "remove" && (
        <RemovePasskeyDialog passkey={dialog.passkey} {...dialogProps} />
      )}
      {dialog?.kind === "sign-in-again" && (
        <SignInAgainDialog onClose={dialogProps.onClose} />
      )}
    </Page>
  );
}

type PasskeyTableProps = {
  /** Left out until the first answer. */
  passkeys?: PlatformPasskey[];
  onRemove?: (passkey: PlatformPasskey) => void;
};

function PasskeyTable({ passkeys, onRemove }: PasskeyTableProps) {
  const intl = useIntl();
  return (
    <Table
      caption={intl.formatMessage(messages.title)}
      minWidth={440}
      isLoading={passkeys === undefined}
    >
      <thead>
        <tr>
          <th scope="col">
            <FormattedMessage {...messages.name} />
          </th>
          <th scope="col" className={styles.createdAt}>
            <FormattedMessage {...messages.createdAt} />
          </th>
          <td className={styles.menu} />
        </tr>
      </thead>
      <tbody>
        {passkeys?.map((passkey) => (
          <tr key={passkey.id}>
            <th scope="row">{passkey.name}</th>
            <td>
              <FormattedDate value={passkey.createdAt} dateStyle="medium" />
            </td>
            <td>
              <RowMenu
                name={passkey.name}
                actions={[
                  {
                    id: "remove",
                    label: intl.formatMessage(messages.remove),
                    onAction: () => onRemove?.(passkey),
                  },
                ]}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
