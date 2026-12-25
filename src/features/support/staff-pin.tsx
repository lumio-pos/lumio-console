import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { Detail } from "../../components/ui/detail-list/detail-list.tsx";

const messages = defineMessages({
  name: { id: "support.staffPin.name", defaultMessage: "PIN kasir" },
  hidden: { id: "support.staffPin.hidden", defaultMessage: "Disembunyikan" },
});

/** Always the same words: the API never sends a PIN, in any form. */
export function StaffPin() {
  const intl = useIntl();
  return (
    <Detail name={intl.formatMessage(messages.name)}>
      <FormattedMessage {...messages.hidden} />
    </Detail>
  );
}
