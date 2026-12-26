import { useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { Button } from "../../../components/ui/button/button.tsx";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { BackRow } from "./back-row.tsx";
import { backMessage } from "./back-message.ts";
import { type Setback, SignInBanner } from "./notice-banner.tsx";
import { firstClickOnly } from "./second-click.ts";

const messages = defineMessages({
  title: {
    id: "auth.signIn.passkey.title",
    defaultMessage: "Lanjut dengan passkey",
  },
  intro: {
    id: "auth.signIn.passkey.intro",
    defaultMessage:
      "Pakai sidik jari, wajah, atau PIN perangkat tempat passkey kamu tersimpan.",
  },
  use: { id: "auth.signIn.passkey.use", defaultMessage: "Pakai passkey" },
});

type PasskeyStepProps = {
  /** Empty after Google, which tells only the API who it is. */
  email: string;
  notice: Setback | undefined;
  failure: Error | null;
  /** Ends when the person is signed in, or `failure` or `notice` says why not. */
  onPasskey: () => Promise<void>;
  onBack: () => void;
};

/** The last page of the sign-in for a person without an authenticator app. */
export function PasskeyStep({
  email,
  notice,
  failure,
  onPasskey,
  onBack,
}: PasskeyStepProps) {
  const intl = useIntl();
  const [isSending, setIsSending] = useState(false);
  const isWaiting = Boolean(useWaitMinutes(failure));

  async function signIn() {
    setIsSending(true);
    await onPasskey();
    setIsSending(false);
  }

  return (
    <>
      <AuthHeading title={intl.formatMessage(messages.title)}>
        <FormattedMessage {...messages.intro} />
      </AuthHeading>
      <AuthCard banner={<SignInBanner failure={failure} notice={notice} />}>
        <Button
          isFullWidth
          isPending={isSending}
          isDisabled={isWaiting}
          onClick={firstClickOnly(() => void signIn())}
        >
          <FormattedMessage {...messages.use} />
        </Button>
        <BackRow
          label={backMessage(email)}
          isDisabled={isSending}
          onBack={onBack}
        />
      </AuthCard>
    </>
  );
}
