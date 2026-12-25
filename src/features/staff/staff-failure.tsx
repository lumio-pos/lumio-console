import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import { ApiError } from "../../lib/api/request.ts";

const lastOwnerMessage = defineMessage({
  id: "staff.failure.lastOwner",
  defaultMessage: "Kamu Owner aktif satu-satunya",
});
const nextMessages = defineMessages({
  changeRole: {
    id: "staff.failure.lastOwner.changeRole",
    defaultMessage: "Jadikan staf aktif lain Owner dulu, baru ganti peranmu.",
  },
  sendLink: {
    id: "staff.failure.lastOwner.sendLink",
    defaultMessage: "Jadikan staf aktif lain Owner dulu, baru kirim link baru.",
  },
  remove: {
    id: "staff.failure.lastOwner.remove",
    defaultMessage: "Jadikan staf aktif lain Owner dulu, baru hapus akunmu.",
  },
});

type StaffFailureProps = {
  error: Error | null;
  /** What the person tried to do. */
  action: keyof typeof nextMessages;
};

/** Why a change of a person failed. */
export function StaffFailure({ error, action }: StaffFailureProps) {
  const intl = useIntl();
  // An invited Owner does not count, so the text asks for an active one.
  // Whoever reads this is an active Owner, so the last one can be nobody else.
  if (error instanceof ApiError && error.hasCode("E-700005")) {
    return (
      <StatusBanner tone="error" title={intl.formatMessage(lastOwnerMessage)}>
        <FormattedMessage {...nextMessages[action]} />
      </StatusBanner>
    );
  }
  return <FailureBanner error={error} />;
}
