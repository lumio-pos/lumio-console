import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { Dialog, DialogFooter } from "../../../components/ui/dialog/dialog.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { useToast } from "../../../components/ui/toast/use-toast.ts";
import {
  createPlatformPasskey,
  startPlatformPasskeyCreation,
} from "../../../lib/api/generated/endpoints.ts";
import type { PlatformPasskeyCreate } from "../../../lib/api/generated/model/index.valibot.ts";
import { isError, isUnclear } from "../../../lib/api/request.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import { makePasskey, PasskeyNotFinished } from "./credential.ts";
import { fullMessage } from "./limit.ts";
import { PasskeyNameForm } from "./passkey-name-form.tsx";
import { usePasskeyDialog } from "./use-passkey-dialog.ts";

const messages = defineMessages({
  title: { id: "passkeys.add", defaultMessage: "Tambah passkey" },
  advice: {
    id: "passkeys.add.advice",
    defaultMessage:
      "Buat di perangkat lain juga, supaya kamu tetap bisa masuk kalau satu hilang.",
  },
  cancel: { id: "passkeys.add.cancel", defaultMessage: "Batal" },
  make: { id: "passkeys.add.make", defaultMessage: "Buat passkey" },
  notMadeTitle: {
    id: "passkeys.add.notMadeTitle",
    defaultMessage: "Passkey belum dibuat",
  },
  notMade: { id: "passkeys.add.notMade", defaultMessage: "Coba lagi." },
  onDeviceTitle: {
    id: "passkeys.add.onDeviceTitle",
    defaultMessage: "Perangkat ini sudah punya passkey",
  },
  onDevice: {
    id: "passkeys.add.onDevice",
    defaultMessage: "Buat passkey baru di perangkat lain.",
  },
  savedBefore: {
    id: "passkeys.add.savedBefore",
    defaultMessage: "Passkey tadi ternyata sudah tersimpan",
  },
});
const doneMessage = defineMessage<{ name: string }>({
  id: "passkeys.add.done",
  defaultMessage: "{name} sudah ditambahkan",
});

type AddPasskeyDialogProps = {
  /** Also after one that did not come. */
  onAnswer: () => void;
  onSessionTooOld: () => void;
  onClose: () => void;
};

export function AddPasskeyDialog({
  onAnswer,
  onSessionTooOld,
  onClose,
}: AddPasskeyDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const openDialog = usePasskeyDialog();
  const nameRef = useRef<HTMLInputElement>(null);
  // The API may have stored it, although no clear answer came. The next try
  // sends it again, because the device would refuse to make a second one.
  const lostTry = useRef<PlatformPasskeyCreate>(null);

  const { mutate, isPending, error } = useMutation({
    mutationFn: async (name: string) => {
      const passkey = { ...(lostTry.current ?? (await make())), name };
      lostTry.current = null;
      try {
        await createPlatformPasskey(passkey);
      } catch (failure) {
        if (isUnclear(failure)) lostTry.current = passkey;
        throw failure;
      }
    },
    onSuccess: (_result, name) => {
      showToast(intl.formatMessage(doneMessage, { name }));
      onClose();
    },
    onError: (failure) => {
      if (isError(failure, "E-700029")) return onSessionTooOld();
      // Stored under the name of the lost try.
      if (isError(failure, "E-100009")) {
        showToast(intl.formatMessage(messages.savedBefore), "neutral");
        return onClose();
      }
      nameRef.current?.focus();
    },
    onSettled: onAnswer,
  });
  const isWaiting = Boolean(useWaitMinutes(error));

  async function make() {
    const signal = openDialog();
    const { result } = await startPlatformPasskeyCreation({ signal });
    const credential = await makePasskey(result.publicKey, signal);
    return { id: crypto.randomUUID(), credential };
  }

  return (
    <Dialog
      title={intl.formatMessage(messages.title)}
      description={<FormattedMessage {...messages.advice} />}
      isBusy={isPending}
      onClose={onClose}
    >
      <AddFailure error={error} />
      <PasskeyNameForm ref={nameRef} isSending={isPending} onSubmit={mutate}>
        <DialogFooter>
          <Button variant="secondary" isDisabled={isPending} onPress={onClose}>
            <FormattedMessage {...messages.cancel} />
          </Button>
          <Button type="submit" isPending={isPending} isDisabled={isWaiting}>
            <FormattedMessage {...messages.make} />
          </Button>
        </DialogFooter>
      </PasskeyNameForm>
    </Dialog>
  );
}

function AddFailure({ error }: { error: Error | null }) {
  const intl = useIntl();
  if (error instanceof PasskeyNotFinished && error.isOnDevice) {
    return (
      <StatusBanner
        tone="warning"
        title={intl.formatMessage(messages.onDeviceTitle)}
      >
        <FormattedMessage {...messages.onDevice} />
      </StatusBanner>
    );
  }
  if (error instanceof PasskeyNotFinished || isError(error, "E-700030")) {
    return (
      <StatusBanner
        tone="error"
        title={intl.formatMessage(messages.notMadeTitle)}
      >
        <FormattedMessage {...messages.notMade} />
      </StatusBanner>
    );
  }
  if (isError(error, "E-700031")) {
    return (
      <StatusBanner tone="error">
        <FormattedMessage {...fullMessage} />
      </StatusBanner>
    );
  }
  return <FailureBanner error={error} />;
}
