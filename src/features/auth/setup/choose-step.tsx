import { useId, useRef, useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { completePlatformSetup } from "../../../lib/api/generated/endpoints.ts";
import type {
  PlatformPasskeyCreation,
  PlatformSetup,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { isError, isUnclear } from "../../../lib/api/request.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { AuthLayout } from "../components/auth-layout.tsx";
import { OrDivider } from "../components/or-divider.tsx";
import { makePasskey, PasskeyNotFinished } from "../passkeys/credential.ts";
import { PasskeyNameForm } from "../passkeys/passkey-name-form.tsx";
import { usePasskeyDialog } from "../passkeys/use-passkey-dialog.ts";

const messages = defineMessages({
  documentTitle: {
    id: "auth.setup.choose.documentTitle",
    defaultMessage: "Aktifkan akun · Lumio Console",
  },
  title: { id: "auth.setup.choose.title", defaultMessage: "Aktifkan akunmu" },
  make: { id: "auth.setup.choose.make", defaultMessage: "Buat passkey" },
  notMadeTitle: {
    id: "auth.setup.choose.notMadeTitle",
    defaultMessage: "Passkey belum dibuat",
  },
  notMade: {
    id: "auth.setup.choose.notMade",
    defaultMessage: "Coba lagi, atau pakai aplikasi autentikator.",
  },
  useApp: {
    id: "auth.setup.choose.useApp",
    defaultMessage: "Pakai aplikasi autentikator",
  },
});
const introMessage = defineMessage<{ name: string; email: string }>({
  id: "auth.setup.choose.intro",
  defaultMessage: "Halo, {name}. Pilih cara masuk untuk {email}.",
});

type ChooseStepProps = {
  token: string;
  account: PlatformSetup;
  failure: Error | null;
  onFailure: (failure: Error | null) => void;
  /** Gives what this try needs. Each is worth one try. */
  readCreation: (signal: AbortSignal) => Promise<PlatformPasskeyCreation>;
  /** The API may have taken the passkey. */
  onAnswerLost: () => void;
  onAccountReady: () => void;
  onLinkRefused: () => void;
  /** Opens the page of the app, or fails like a try. */
  onUseApp: (signal: AbortSignal) => Promise<void>;
};

/** The first page of the set-up. */
export function ChooseStep({
  token,
  account: { name, email },
  failure,
  onFailure,
  readCreation,
  onAnswerLost,
  onAccountReady,
  onLinkRefused,
  onUseApp,
}: ChooseStepProps) {
  const intl = useIntl();
  const introId = useId();
  const refusalId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const openDialog = usePasskeyDialog();
  const [sending, setSending] = useState<"passkey" | "app" | null>(null);
  const isSending = sending !== null;
  const isWaiting = Boolean(useWaitMinutes(failure));
  const isNotMade =
    failure instanceof PasskeyNotFinished || isError(failure, "E-700030");

  async function activate(passkeyName: string, signal: AbortSignal) {
    const { publicKey } = await readCreation(signal);
    const credential = await makePasskey(publicKey, signal);
    try {
      await completePlatformSetup({
        token,
        passkey: { id: crypto.randomUUID(), name: passkeyName, credential },
      });
    } catch (error) {
      if (isUnclear(error)) onAnswerLost();
      throw error;
    }
    onAccountReady();
  }

  async function run(
    way: typeof sending,
    send: (signal: AbortSignal) => Promise<void>,
  ) {
    const signal = openDialog();
    // Not a wait, which goes on whatever the person chooses.
    if (!isWaiting) onFailure(null);
    setSending(way);
    try {
      await send(signal);
    } catch (error) {
      if (signal.aborted) return;
      if (isError(error, "E-700002")) return onLinkRefused();
      onFailure(error as Error);
      // The button had the focus, and a wait disables it.
      nameRef.current?.focus();
    } finally {
      setSending(null);
    }
  }

  return (
    <AuthLayout>
      <title>{intl.formatMessage(messages.documentTitle)}</title>
      <AuthHeading title={intl.formatMessage(messages.title)} introId={introId}>
        <FormattedMessage {...introMessage} values={{ name, email }} />
      </AuthHeading>
      <AuthCard
        banner={
          isNotMade ? (
            <StatusBanner
              id={refusalId}
              tone="error"
              title={intl.formatMessage(messages.notMadeTitle)}
            >
              <FormattedMessage {...messages.notMade} />
            </StatusBanner>
          ) : (
            <FailureBanner error={failure} />
          )
        }
      >
        <PasskeyNameForm
          ref={nameRef}
          isSending={isSending}
          // The focus skips the heading, so a screen reader reads its text here.
          describedBy={isNotMade ? refusalId : introId}
          onSubmit={(passkeyName) =>
            void run("passkey", (signal) => activate(passkeyName, signal))
          }
        >
          <Button
            type="submit"
            isFullWidth
            isPending={sending === "passkey"}
            isDisabled={isWaiting || sending === "app"}
          >
            <FormattedMessage {...messages.make} />
          </Button>
        </PasskeyNameForm>
        <OrDivider />
        <Button
          variant="secondary"
          isFullWidth
          isPending={sending === "app"}
          isDisabled={sending === "passkey"}
          onPress={() => void run("app", onUseApp)}
        >
          <FormattedMessage {...messages.useApp} />
        </Button>
      </AuthCard>
    </AuthLayout>
  );
}
