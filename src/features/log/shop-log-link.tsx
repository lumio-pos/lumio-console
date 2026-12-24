import { ClockCounterClockwiseIcon } from "@phosphor-icons/react";
import { defineMessage, FormattedMessage } from "react-intl";
import { ButtonLink } from "../../components/ui/button/button-link.tsx";

const message = defineMessage({
  id: "log.shopLink",
  defaultMessage: "Riwayat aktivitas",
});

/** Opens the log with this shop chosen. */
export function ShopLogLink({ tenantId }: { tenantId: string }) {
  return (
    <ButtonLink
      to="/log"
      search={{ tenantId }}
      variant="secondary"
      size="small"
      icon={<ClockCounterClockwiseIcon />}
    >
      <FormattedMessage {...message} />
    </ButtonLink>
  );
}
