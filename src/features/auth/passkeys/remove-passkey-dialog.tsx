import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { ConfirmDialog } from "../../../components/ui/dialog/confirm-dialog.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { useToast } from "../../../components/ui/toast/use-toast.ts";
import { useDeletePlatformPasskey } from "../../../lib/api/generated/endpoints.ts";
import type { PlatformPasskey } from "../../../lib/api/generated/model/index.valibot.ts";
import { isError } from "../../../lib/api/request.ts";

const messages = defineMessages({
  loss: {
    id: "passkeys.remove.loss",
    defaultMessage:
      "Passkey ini tidak bisa dipakai masuk lagi. Sesimu di browser lain langsung berakhir.",
  },
  confirm: { id: "passkeys.remove", defaultMessage: "Hapus passkey" },
  onlyWay: {
    id: "passkeys.remove.onlyWay",
    defaultMessage: "Ini satu-satunya cara masukmu. Tambah passkey lain dulu.",
  },
  gone: {
    id: "passkeys.remove.gone",
    defaultMessage: "Passkey ini sudah tidak ada",
  },
});
const titleMessage = defineMessage<{ name: string }>({
  id: "passkeys.remove.title",
  defaultMessage: "Hapus {name}?",
});
const doneMessage = defineMessage<{ name: string }>({
  id: "passkeys.remove.done",
  defaultMessage: "{name} sudah dihapus",
});

type RemovePasskeyDialogProps = {
  passkey: PlatformPasskey;
  /** Also after one that did not come. */
  onAnswer: () => void;
  onSessionTooOld: () => void;
  onClose: () => void;
};

export function RemovePasskeyDialog({
  passkey: { id, name },
  onAnswer,
  onSessionTooOld,
  onClose,
}: RemovePasskeyDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const { mutate, isPending, error } = useDeletePlatformPasskey({
    mutation: {
      onSuccess: () => {
        showToast(intl.formatMessage(doneMessage, { name }));
        onClose();
      },
      onError: (failure) => {
        if (isError(failure, "E-700029")) onSessionTooOld();
        if (isError(failure, "E-700028")) {
          showToast(intl.formatMessage(messages.gone), "neutral");
          onClose();
        }
      },
      onSettled: onAnswer,
    },
  });

  return (
    <ConfirmDialog
      title={intl.formatMessage(titleMessage, { name })}
      confirmLabel={intl.formatMessage(messages.confirm)}
      tone="danger"
      isPending={isPending}
      failure={
        isError(error, "E-700027") ? (
          <StatusBanner tone="error">
            <FormattedMessage {...messages.onlyWay} />
          </StatusBanner>
        ) : (
          <FailureBanner error={error} />
        )
      }
      onConfirm={() => mutate({ passkeyId: id })}
      onClose={onClose}
    >
      <FormattedMessage {...messages.loss} />
    </ConfirmDialog>
  );
}
