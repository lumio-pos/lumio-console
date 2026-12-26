import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { ConfirmDialog } from "../../../components/ui/dialog/confirm-dialog.tsx";
import { useSignOut } from "../use-sign-out.ts";

const messages = defineMessages({
  title: { id: "passkeys.signInAgain", defaultMessage: "Masuk lagi dulu" },
  reason: {
    id: "passkeys.signInAgain.reason",
    defaultMessage:
      "Demi keamanan, passkey hanya bisa ditambah atau dihapus dalam 10 menit setelah masuk.",
  },
  confirm: {
    id: "passkeys.signInAgain.confirm",
    defaultMessage: "Masuk lagi",
  },
});

/** For a session that is too old to change the passkeys. */
export function SignInAgainDialog({ onClose }: { onClose: () => void }) {
  const intl = useIntl();
  const { signOut, isSigningOut, error } = useSignOut({
    returnTo: "/passkeys",
  });
  return (
    <ConfirmDialog
      title={intl.formatMessage(messages.title)}
      confirmLabel={intl.formatMessage(messages.confirm)}
      tone="primary"
      isPending={isSigningOut}
      failure={<FailureBanner error={error} />}
      onConfirm={signOut}
      onClose={onClose}
    >
      <FormattedMessage {...messages.reason} />
    </ConfirmDialog>
  );
}
